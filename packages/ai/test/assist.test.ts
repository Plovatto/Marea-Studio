import { describe, expect, it } from 'vitest';
import {
  ANSWER_MAX_CHARS,
  assist,
  MAX_TOOL_CALLS,
  MESSAGE_MAX,
  REPLY_MAX,
  type ModelCaller,
  type ModelRequest,
} from '../src/index.ts';
import { ownKeyStore } from '../src/store.ts';
import { callTools, fail, reply } from '../src/testing.ts';
import { fixtureSite } from './tools-fixture.ts';

const site = fixtureSite();
const hide = { name: 'set_meta', args: { title: 'Novo' } };

function fake(answer: Awaited<ReturnType<ModelCaller>>) {
  const requests: ModelRequest[] = [];
  const call: ModelCaller = (_model, request) => {
    requests.push(request);
    return Promise.resolve(answer);
  };
  return { call, requests };
}

const ask = (call: ModelCaller, message = 'Change the title') =>
  assist({ site, message, locale: 'pt-BR', call, store: ownKeyStore });

describe('assist', () => {
  it('sends the page and the request and returns the tool calls', async () => {
    const model = fake(callTools(hide));

    const result = await ask(model.call);

    expect(result).toMatchObject({
      ok: true,
      answer: { calls: [hide], reply: null, limited: false },
    });
    const texts = model.requests[0]?.contents[0]?.parts;
    expect(texts).toEqual([
      { text: `Current page: ${JSON.stringify(site)}` },
      { text: 'Request: Change the title' },
    ]);
  });

  it('returns a text answer as the reply, cut to the limit', async () => {
    const model = fake(reply(`  ${'é'.repeat(REPLY_MAX + 5)}  `));

    const result = await ask(model.call);

    expect(result).toMatchObject({ ok: true, answer: { calls: [], reply: 'é'.repeat(REPLY_MAX) } });
  });

  it('keeps only the allowed number of calls and says so', async () => {
    const calls = Array.from({ length: MAX_TOOL_CALLS + 1 }, () => hide);

    const result = await ask(fake(callTools(...calls)).call);

    expect(result.ok && result.answer.calls).toHaveLength(MAX_TOOL_CALLS);
    expect(result.ok && result.answer.limited).toBe(true);
  });

  it.each([
    ['an empty answer', reply('   ')],
    ['a huge answer', callTools({ name: 'set_meta', args: { t: 'a'.repeat(ANSWER_MAX_CHARS) } })],
  ])('refuses %s', async (_name, answer) => {
    expect(await ask(fake(answer).call)).toEqual({ ok: false, error: 'ai.answer_invalid' });
  });

  const forbidden = { name: 'delete_site', args: {} };

  it.each([
    ['alone', [forbidden]],
    ['beside an allowed one', [hide, forbidden]],
    ['past the call limit', [...Array.from({ length: MAX_TOOL_CALLS }, () => hide), forbidden]],
  ])('refuses the whole answer when it asks for a forbidden tool %s', async (_name, calls) => {
    expect(await ask(fake(callTools(...calls)).call)).toEqual({
      ok: false,
      error: 'ai.tool_unknown',
    });
  });

  it('hides invisible characters in the page and the request from the model', async () => {
    const model = fake(callTools(hide));
    const hidden = '\u{202A}\u{202E}\u{2066}\u{2069}\u{200B}\u{2060}\u{2064}\u{FEFF}\u{E0041}';
    const planted = { ...site, meta: { ...site.meta, title: `Pão${hidden}` } };

    await assist({
      site: planted,
      message: `Change${hidden} the title`,
      locale: 'pt-BR',
      call: model.call,
      store: ownKeyStore,
    });

    const sent = JSON.stringify(model.requests[0]?.contents);
    for (const character of hidden) expect(sent).not.toContain(character);
    expect(sent).toContain('Request: Change the title');
    expect(planted.meta.title).toBe(`Pão${hidden}`);
  });

  const scotland = '\u{1F3F4}\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}\u{E007F}';

  const unchanged = (name: string, text: string): [string, string, string] => [name, text, text];

  it.each<[string, string, string]>([
    unchanged('a Scotland flag', scotland),
    unchanged('a soft hyphen', 'Bäcke\u{AD}rei'),
    unchanged('direction marks', 'a\u{200E}b\u{200F}c\u{61C}d'),
    unchanged('an Arabic number sign', '\u{600}12'),
    unchanged('joiners', 'a\u{200C}b\u{200D}c'),
    ['tags without a flag', 'a\u{E0067}\u{E0062}\u{E007F}b', 'ab'],
    ['tags without the end tag', '\u{1F3F4}\u{E0067}\u{E0062}\u{E0073}', '\u{1F3F4}'],
    ['tags after a flag', `${scotland}\u{E0061}`, scotland],
    ['tags too long for a flag', `\u{1F3F4}${'\u{E0061}'.repeat(7)}\u{E007F}`, '\u{1F3F4}'],
  ])('sends the model what it may see of %s', async (_name, text, left) => {
    const model = fake(callTools(hide));

    await ask(model.call, `Write ${text} now`);

    expect(model.requests[0]?.contents[0]?.parts[1]).toEqual({
      text: `Request: Write ${left} now`,
    });
  });

  it.each(['', '  ', 'ab', 'a'.repeat(MESSAGE_MAX + 1)])(
    'never calls the model for the request %j',
    async (message) => {
      const model = fake(callTools(hide));

      expect(await ask(model.call, message)).toEqual({ ok: false, error: 'ai.answer_invalid' });
      expect(model.requests).toHaveLength(0);
    },
  );

  it('passes on the failure of the model chain', async () => {
    expect(await ask(fake(fail('key_rejected')).call)).toEqual({
      ok: false,
      error: 'ai.key_rejected',
    });
  });
});

describe('assist for an own style', () => {
  const make = (kind: string) => ({
    name: 'create_custom_style',
    args: { kind, style: { name: 'Neon' } },
  });
  const askFor = (call: ModelCaller) =>
    assist({
      site,
      message: 'Neon rosa',
      locale: 'pt-BR',
      style: 'buttons',
      call,
      store: ownKeyStore,
    });

  it('offers only the creation tool and the way to say no, and names the kind', async () => {
    const model = fake(callTools(make('buttons')));

    await askFor(model.call);

    expect(model.requests[0]?.tools.map((tool) => tool.name)).toEqual([
      'create_custom_style',
      'cannot_do',
    ]);
    expect(model.requests[0]?.system).toContain('with kind "buttons"');
  });

  it('keeps one call of the asked kind and drops everything else', async () => {
    const calls = [hide, make('cards'), make('buttons'), make('buttons')];

    const result = await askFor(fake(callTools(...calls)).call);

    expect(result).toMatchObject({
      ok: true,
      answer: { calls: [make('buttons')], limited: false },
    });
  });

  it.each([
    ['another kind', callTools(make('cards'))],
    ['another tool', callTools(hide)],
    ['no arguments', callTools({ name: 'create_custom_style', args: {} })],
    ['a text reply', reply('Que tal um rosa?')],
    [
      'a text reply and a dropped call',
      { ok: true as const, parts: [{ text: 'Feito' }, { functionCall: hide }] },
    ],
  ])('refuses an answer with only %s', async (_name, answer) => {
    expect(await askFor(fake(answer).call)).toEqual({
      ok: false,
      error: 'ai.answer_invalid',
    });
  });
});

describe('assist for an own background', () => {
  const call = {
    name: 'create_custom_style',
    args: {
      kind: 'backgrounds',
      preset: { name: 'Areia', background: { type: 'cor', color: '#F4E9D8' } },
    },
  };

  it('asks for one background and keeps only that call', async () => {
    const model = fake(callTools(hide, call, call));

    const result = await assist({
      site,
      message: 'Areia clara',
      locale: 'pt-BR',
      style: 'backgrounds',
      call: model.call,
      store: ownKeyStore,
    });

    expect(model.requests[0]?.system).toContain('with kind "backgrounds"');
    expect(result).toMatchObject({ ok: true, answer: { calls: [call] } });
  });
});
