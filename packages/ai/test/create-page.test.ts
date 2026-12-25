import { describe, expect, it } from 'vitest';
import {
  createPage,
  DESCRIPTION_MAX,
  DESCRIPTION_MIN,
  MODEL_CHAINS,
  PAGE_TOOL_CALLS,
  pageToolDeclarations,
  type ExhaustionStore,
  type ModelAnswer,
  type ModelCaller,
  type ModelRequest,
} from '../src/index.ts';
import { talkTools } from '../src/talk/read.ts';
import { callTools, createFakeCaller, fail, reply } from '../src/testing.ts';
import {
  CTA,
  FOREIGN_IMAGE,
  fixtureSite,
  HERO,
  makeContext,
  MISSING_ID,
  OWN_IMAGE,
} from './tools-fixture.ts';

const DESCRIPTION = 'Padaria artesanal em Curitiba, pães de fermentação natural.';
const STRONG = 'gemini-3.8-flash';
const SECOND = 'gemini-3.6-flash';

const freshStore = (): ExhaustionStore => {
  const marks = new Map<string, number>();
  return {
    isExhausted: (model, now) => Promise.resolve((marks.get(model) ?? 0) > now),
    markExhausted: (model, until) => {
      marks.set(model, until);
      return Promise.resolve();
    },
  };
};

const title = (value: string) => ({
  name: 'update_text',
  args: { sectionId: HERO, field: 'title', value },
});

const buildWith = (call: ModelCaller, description = DESCRIPTION) => {
  const base = fixtureSite();
  const before = structuredClone(base);
  const result = createPage({ base, description, call, store: freshStore(), ctx: makeContext() });
  return { base, before, result };
};

const scripted = (answers: ModelAnswer[]) => createFakeCaller({ [STRONG]: answers });

describe('create page', () => {
  it('builds a valid site from the tool calls of the strong model', async () => {
    const fake = scripted([
      callTools(
        { name: 'set_meta', args: { title: 'Padaria Lua', description: 'Pães naturais' } },
        title('Pão de verdade, todo dia'),
        { name: 'update_text', args: { sectionId: CTA, field: 'button', value: 'Encomendar' } },
        { name: 'add_section', args: { type: 'faq' } },
      ),
    ]);
    const { base, before, result } = buildWith(fake.call);

    const page = await result;

    expect(page.ok).toBe(true);
    if (!page.ok) return;
    expect(page.model).toBe(STRONG);
    expect(page.site.meta).toEqual({ title: 'Padaria Lua', description: 'Pães naturais' });
    expect(page.site.sections.find((section) => section.id === HERO)?.content).toMatchObject({
      title: 'Pão de verdade, todo dia',
    });
    expect(page.site.sections).toHaveLength(base.sections.length + 1);
    expect(base).toEqual(before);
    expect(fake.calls).toEqual([STRONG]);
  });

  it('accepts a contact section that carries items and keeps its default fields', async () => {
    const fake = scripted([
      callTools({
        name: 'add_section',
        args: { type: 'contact', items: [{ title: 'Name', text: 'Your name' }] },
      }),
    ]);

    const page = await buildWith(fake.call).result;

    expect(page.ok).toBe(true);
    if (!page.ok) return;
    const added = page.site.sections.find((section) => section.type === 'contact');
    expect(added?.items.every((item) => 'label' in item)).toBe(true);
  });

  it('uses only the heavy chain and fails over to its next model', async () => {
    const fake = createFakeCaller({
      [STRONG]: [fail('unavailable')],
      [SECOND]: [callTools(title('Second model'))],
    });

    const page = await buildWith(fake.call).result;

    expect(page).toMatchObject({ ok: true, model: SECOND });
    expect(fake.calls).toEqual([STRONG, SECOND]);
    expect(MODEL_CHAINS.heavy).toEqual([STRONG, SECOND]);
  });

  it.each([
    ['a text answer without tool calls', reply('Here is your page')],
    ['an unknown tool', callTools({ name: 'run_script', args: {} })],
    ['an argument outside the schema', callTools({ name: 'set_meta', args: { title: '' } })],
    ['an unknown field', callTools({ name: 'set_meta', args: { title: 'Ok', html: '<b>' } })],
    [
      'a section that does not exist',
      callTools({
        name: 'update_text',
        args: { sectionId: MISSING_ID, field: 'title', value: 'x' },
      }),
    ],
    [
      'an image of another site',
      callTools({
        name: 'set_background',
        args: {
          sectionId: HERO,
          background: { type: 'imagem', imageKey: FOREIGN_IMAGE, effect: 'zoom', overlay: 0 },
        },
      }),
    ],
    ['one good call then a bad one', callTools(title('Good'), { name: 'nope', args: {} })],
  ])('creates nothing for %s', async (_case, answer) => {
    const { base, before, result } = buildWith(scripted([answer]).call);

    expect(await result).toEqual({ ok: false, error: 'ai.answer_invalid' });
    expect(base).toEqual(before);
  });

  it('accepts an own image and exactly the call limit, and refuses one call more', async () => {
    const own = {
      name: 'set_background',
      args: {
        sectionId: HERO,
        background: { type: 'imagem', imageKey: OWN_IMAGE, effect: 'zoom', overlay: 45 },
      },
    };
    const atLimit = Array.from({ length: PAGE_TOOL_CALLS - 1 }, (_unused, index) =>
      title(`Title ${String(index)}`),
    );

    const ok = await buildWith(scripted([callTools(own, ...atLimit)]).call).result;
    const over = await buildWith(scripted([callTools(own, ...atLimit, title('One more'))]).call)
      .result;

    expect(ok.ok).toBe(true);
    expect(over).toEqual({ ok: false, error: 'ai.answer_invalid' });
  });

  it.each([
    ['ai.exhausted', 'quota_daily'],
    ['ai.key_rejected', 'key_rejected'],
    ['ai.blocked', 'blocked'],
  ] as const)('passes on %s from the chain', async (error, kind) => {
    const fake = createFakeCaller({ [STRONG]: [fail(kind)], [SECOND]: [fail(kind)] });

    expect(await buildWith(fake.call).result).toEqual({ ok: false, error });
  });

  it.each([
    ['too short', 'x'.repeat(DESCRIPTION_MIN - 1), false],
    ['at the minimum', 'x'.repeat(DESCRIPTION_MIN), true],
    ['at the maximum', 'x'.repeat(DESCRIPTION_MAX), true],
    ['too long', 'x'.repeat(DESCRIPTION_MAX + 1), false],
    ['blank after trimming', ` ${' '.repeat(DESCRIPTION_MIN)} `, false],
    ['with a control character', `Padaria${String.fromCodePoint(0)} artesanal`, false],
  ])('checks a description %s before calling the model', async (_case, description, valid) => {
    const fake = scripted([callTools(title('Ok'))]);

    const page = await buildWith(fake.call, description).result;

    expect(page.ok).toBe(valid);
    expect(fake.calls).toHaveLength(valid ? 1 : 0);
  });

  it('sends the description as data in its own part, with the declared tools', async () => {
    const requests: ModelRequest[] = [];
    const call: ModelCaller = (_model, request) => {
      requests.push(request);
      return Promise.resolve(callTools(title('Ok')));
    };

    await buildWith(call).result;

    const [request] = requests;
    expect(request?.contents).toHaveLength(1);
    expect(request?.contents[0]?.parts.at(-1)).toEqual({
      text: `Business description: ${DESCRIPTION}`,
    });
    expect(request?.system).not.toContain(DESCRIPTION);
    expect(request?.tools).toEqual([
      ...pageToolDeclarations(),
      ...talkTools('plan_page', 'stop_page'),
    ]);
  });
});

describe('hidden text on the way to the model', () => {
  it('removes invisible characters from the starting page and the description', async () => {
    const hidden = '\u{202E}\u{200B}\u{E0041}';
    const requests: ModelRequest[] = [];
    const call: ModelCaller = (_model, request) => {
      requests.push(request);
      return Promise.resolve(callTools(title('Pão quente')));
    };

    await buildWith(call, `${DESCRIPTION}${hidden}`).result;

    const sent = JSON.stringify(requests[0]?.contents);
    for (const character of hidden) expect(sent).not.toContain(character);
    expect(sent).toContain(`Business description: ${DESCRIPTION}"`);
  });
});
