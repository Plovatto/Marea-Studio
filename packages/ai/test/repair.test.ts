import type { SourceField } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import {
  assist,
  createPage,
  translateLanguages,
  type ModelAnswer,
  type ModelCaller,
  type ModelRequest,
} from '../src/index.ts';
import { ownKeyStore } from '../src/store.ts';
import { callTools, fail, reply } from '../src/testing.ts';
import { fixtureSite, HERO, makeContext, MISSING_ID } from './tools-fixture.ts';

function answering(...answers: ModelAnswer[]) {
  const requests: ModelRequest[] = [];
  const models: string[] = [];
  const call: ModelCaller = (model, request) => {
    models.push(model);
    requests.push(request);
    return Promise.resolve(answers[requests.length - 1] ?? fail('unavailable'));
  };
  const noteAt = (index: number) => requests[index]?.system.split('<repair>')[1] ?? '';
  return { call, requests, models, noteAt };
}

const title = (value: string, sectionId = HERO) => ({
  name: 'update_text',
  args: { sectionId, field: 'title', value },
});

const SECRET = 'segredo do dono ';
const TOO_LONG = title(SECRET.repeat(20));
const LONG_META = { name: 'set_meta', args: { title: SECRET.repeat(20) } };
const STYLE = { name: 'create_custom_style', args: { kind: 'buttons', style: { name: 'Neon' } } };

const page = (call: ModelCaller) =>
  createPage({
    base: fixtureSite(),
    description: 'Padaria artesanal em Curitiba',
    call,
    store: ownKeyStore,
    ctx: makeContext(),
  });

const ask = (call: ModelCaller, style?: 'buttons') =>
  assist({
    site: fixtureSite(),
    message: 'Mude o título',
    locale: 'pt-BR',
    style,
    call,
    store: ownKeyStore,
  });

describe('repair of a page', () => {
  it('asks the same model once more and names the problem without the text', async () => {
    const model = answering(callTools(TOO_LONG), callTools(title('Curto')));

    const result = await page(model.call);

    expect(result.ok).toBe(true);
    expect(model.models).toEqual(['gemini-3.8-flash', 'gemini-3.8-flash']);
    expect(model.noteAt(1)).toContain('must have 0 to 120 characters');
    expect(model.noteAt(1)).not.toContain('segredo');
    expect(model.requests[1]?.contents).toEqual(model.requests[0]?.contents);
    expect(model.requests[1]?.system.startsWith(model.requests[0]?.system ?? '-')).toBe(true);
    expect(model.noteAt(0)).toBe('');
  });

  it.each([
    ['a missing section', title('Oi', MISSING_ID), 'sectionId is not a section of the page'],
    [
      'a missing item',
      { name: 'remove_item', args: { sectionId: HERO, itemId: MISSING_ID } },
      'itemId is not an item of that section',
    ],
    [
      'an unknown field',
      { name: 'set_meta', args: { [SECRET]: 'x' } },
      'field that does not exist',
    ],
    ['a value of the wrong type', { name: 'set_meta', args: { title: 5 } }, 'must be string'],
    [
      'a number over the limit',
      { name: 'set_theme', args: { energy: 900 } },
      'set_theme.energy must be at most 100',
    ],
    [
      'a number under the limit',
      { name: 'set_theme', args: { energy: -1 } },
      'set_theme.energy must be at least 0',
    ],
    [
      'an unknown font',
      { name: 'set_theme', args: { fontBody: SECRET } },
      'set_theme.fontBody is not an allowed value',
    ],
  ])('explains %s', async (_name, call, hint) => {
    const model = answering(callTools(call));

    expect(await page(model.call)).toEqual({ ok: false, error: 'ai.answer_invalid' });
    expect(model.noteAt(1)).toContain(hint);
    expect(model.noteAt(1)).not.toContain('segredo');
  });

  it.each([
    ['invalid twice', callTools(TOO_LONG)],
    ['no answer the second time', fail('rate')],
  ])('stops after one repair: %s', async (_name, second) => {
    const model = answering(callTools(TOO_LONG), second, callTools(title('Tarde demais')));

    expect(await page(model.call)).toEqual({ ok: false, error: 'ai.answer_invalid' });
    expect(model.requests).toHaveLength(2);
  });

  it('never repairs an answer that asks for a forbidden tool', async () => {
    const model = answering(callTools({ name: 'delete_site', args: {} }));

    expect(await page(model.call)).toEqual({ ok: false, error: 'ai.answer_invalid' });
    expect(model.requests).toHaveLength(1);
  });

  it('never repairs a failure of the models', async () => {
    const model = answering(fail('unavailable'), fail('unavailable'));

    expect(await page(model.call)).toEqual({ ok: false, error: 'ai.unavailable' });
    expect(model.models).toEqual(['gemini-3.8-flash', 'gemini-3.6-flash']);
  });
});

describe('repair of an edit', () => {
  it('uses the repaired calls', async () => {
    const model = answering(callTools(LONG_META), callTools(title('Curto')));

    expect(await ask(model.call)).toMatchObject({ ok: true, answer: { calls: [title('Curto')] } });
    expect(model.requests).toHaveLength(2);
  });

  it('keeps the first answer when the repair is no better, for the editor to refuse', async () => {
    const model = answering(callTools(title('Bom'), LONG_META), callTools(LONG_META));

    expect(await ask(model.call)).toMatchObject({
      ok: true,
      answer: { calls: [title('Bom'), LONG_META] },
    });
    expect(model.requests).toHaveLength(2);
  });

  it('refuses a forbidden tool that shows up in the repair', async () => {
    const model = answering(callTools(LONG_META), callTools({ name: 'delete_site', args: {} }));

    expect(await ask(model.call)).toEqual({ ok: false, error: 'ai.tool_unknown' });
  });

  it('asks again for an own style answered in words', async () => {
    const model = answering(reply('Que tal rosa?'), callTools(STYLE));

    expect(await ask(model.call, 'buttons')).toMatchObject({
      ok: true,
      answer: { calls: [STYLE] },
    });
    expect(model.noteAt(1)).toContain('create_custom_style was not called with kind "buttons"');
  });

  it('accepts a sentence without a repair', async () => {
    const model = answering(reply('Isso eu não consigo fazer.'));

    expect(await ask(model.call)).toMatchObject({ ok: true, answer: { calls: [] } });
    expect(model.requests).toHaveLength(1);
  });
});

describe('repair of a translation', () => {
  const fields: SourceField[] = [
    { id: 'a', text: 'Oi {name}', kind: 'line' },
    { id: 'b', text: 'Tchau', kind: 'line' },
  ];
  const json = (value: Record<string, string>) => reply(JSON.stringify(value));

  const run = async (call: ModelCaller, maxCalls?: number) => {
    const charges: number[] = [];
    const [result] = await translateLanguages([{ language: 'en', fields }], {
      main: 'pt-BR',
      terms: [],
      requestId: 'publishrequest0001',
      call,
      store: ownKeyStore,
      maxCalls,
      credits: {
        afford: () => true,
        charge: (_id, credits) => {
          charges.push(credits);
          return Promise.resolve(true);
        },
      },
    });
    return { result, charges };
  };

  it('sends back only the refused texts and charges once', async () => {
    const model = answering(json({ a: 'Hi', b: 'Bye' }), json({ a: 'Hi {name}' }));

    const { result, charges } = await run(model.call);

    expect(result?.error).toBeUndefined();
    expect(result?.accepted).toMatchObject({ a: { text: 'Hi {name}' }, b: { text: 'Bye' } });
    expect(charges).toEqual([1]);
    expect(model.requests[1]?.contents[0]?.parts).toContainEqual({
      text: 'Texts: {"a":"Oi {name}"}',
    });
    expect(model.noteAt(1)).toContain('lost a placeholder');
    expect(model.requests.map((request) => request.relaxed)).toEqual([undefined, true]);
  });

  it('stops after one repair and charges nothing for a useless answer', async () => {
    const model = answering(reply('Sure!'), reply('Sure!'), json({ a: 'Hi {name}', b: 'Bye' }));

    const { result, charges } = await run(model.call);

    expect(result).toMatchObject({ accepted: {}, error: 'translation.output_invalid' });
    expect(charges).toEqual([]);
    expect(model.requests).toHaveLength(2);
  });

  it('keeps what was right when there is no call left for a repair', async () => {
    const model = answering(json({ a: 'Hi', b: 'Bye' }), json({ a: 'Hi {name}' }));

    const { result, charges } = await run(model.call, 1);

    expect(Object.keys(result?.accepted ?? {})).toEqual(['b']);
    expect(result?.error).toBe('translation.output_invalid');
    expect(charges).toEqual([1]);
    expect(model.requests).toHaveLength(1);
  });
});

describe('repair and the calls of one publish', () => {
  it('never takes the call another batch still needs', async () => {
    const model = answering(reply('no'), reply('{"b":"Bye"}'));

    const results = await translateLanguages(
      [
        { language: 'en', fields: [{ id: 'a', text: 'x'.repeat(6000), kind: 'paragraph' }] },
        { language: 'es', fields: [{ id: 'b', text: 'Tchau', kind: 'line' }] },
      ],
      {
        main: 'pt-BR',
        terms: [],
        requestId: 'publishrequest0001',
        call: model.call,
        store: ownKeyStore,
        maxCalls: 2,
        credits: { afford: () => true, charge: () => Promise.resolve(true) },
      },
    );

    expect(model.requests).toHaveLength(2);
    expect(results.map((result) => result.error)).toEqual([
      'translation.output_invalid',
      undefined,
    ]);
  });
});
