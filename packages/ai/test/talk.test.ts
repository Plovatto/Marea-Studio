import { describe, expect, it } from 'vitest';
import {
  assist,
  assistAnswerSchema,
  clarifiedSchema,
  createPage,
  intentOf,
  type ModelAnswer,
  type ModelCaller,
  type ModelRequest,
} from '../src/index.ts';
import { ownKeyStore } from '../src/store.ts';
import { callTools } from '../src/testing.ts';
import { fixtureSite, HERO, makeContext } from './tools-fixture.ts';

const site = fixtureSite();
const title = { name: 'set_meta', args: { title: 'Novo' } };
const help = {
  name: 'answer_help',
  args: { answer: 'É no topo.', steps: ['Clique em "Publicar"'] },
};
const question = {
  name: 'ask_clarification',
  args: { question: 'O que tirar?', options: ['A seção', 'Só os valores'] },
};
const no = { name: 'cannot_do', args: { reason: 'custom_code', explanation: 'Sem código.' } };
const style = {
  name: 'create_custom_style',
  args: { kind: 'buttons', style: { name: 'Neon' } },
};

function answering(...answers: ModelAnswer[]) {
  const requests: ModelRequest[] = [];
  const call: ModelCaller = (_model, request) => {
    requests.push(request);
    return Promise.resolve(answers[requests.length - 1] ?? callTools());
  };
  return { call, requests };
}

const ask = (call: ModelCaller, kind?: 'buttons') =>
  assist({ site, message: 'Um pedido', locale: 'pt-BR', style: kind, call, store: ownKeyStore });

const build = (call: ModelCaller) =>
  createPage({
    base: site,
    description: 'Padaria artesanal em Curitiba',
    call,
    store: ownKeyStore,
    ctx: makeContext(),
  });

describe('intent of an assistant answer', () => {
  it.each([
    ['a change', [title], 'edit_site', 1],
    ['a new style', [style], 'create_custom_style', 1],
    ['a style and a change', [style, title], 'edit_site', 2],
    ['help', [help], 'ask_help', 0],
    ['help that also tries to change the page', [title, help], 'ask_help', 0],
    ['a question', [question], 'needs_clarification', 0],
    ['a question that also tries to change the page', [question, title], 'needs_clarification', 0],
    ['a refusal', [no], 'unsupported', 0],
    ['a partial refusal', [title, no], 'edit_site', 1],
    [
      'a whole new page',
      [{ name: 'cannot_do', args: { reason: 'whole_page', explanation: 'Use o link.' } }],
      'create_site',
      0,
    ],
  ] as const)('reads %s', async (_name, calls, intent, changes) => {
    const model = answering(callTools(...calls));

    const result = await ask(model.call);

    expect(result.ok && intentOf(result.answer)).toBe(intent);
    expect(result.ok && result.answer.calls).toHaveLength(changes);
    expect(model.requests).toHaveLength(1);
  });

  it('keeps what was said next to the changes', async () => {
    const result = await ask(answering(callTools(title, no)).call);

    expect(result.ok && result.answer.talk).toEqual({ kind: 'cannot_do', ...no.args });
  });

  it.each([
    ['one option', { question: 'Qual?', options: ['A primeira'] }],
    ['five options', { question: 'Qual?', options: ['a', 'b', 'c', 'd', 'e'] }],
    ['repeated options', { question: 'Qual?', options: ['a', 'a'] }],
    ['no question', { options: ['a', 'b'] }],
    ['markup', { question: '<b>Qual?</b>', options: ['a', 'b'] }],
    ['an extra field', { question: 'Qual?', options: ['a', 'b'], html: 'x' }],
  ])('refuses a question with %s after one repair', async (_name, args) => {
    const bad = callTools({ name: 'ask_clarification', args });
    const model = answering(bad, bad);

    expect(await ask(model.call)).toEqual({ ok: false, error: 'ai.answer_invalid' });
    expect(model.requests).toHaveLength(2);
  });

  it.each([
    ['a broken help answer', [title, { name: 'answer_help', args: {} }]],
    ['a refusal, a change and a broken question', [no, title, { ...question, args: {} }]],
  ])('never keeps the changes that came with %s', async (_name, calls) => {
    const bad = callTools(...calls);
    const result = await ask(answering(bad, bad).call);

    expect(result.ok ? result.answer.calls : []).toEqual([]);
  });

  it('refuses a forbidden tool next to a help answer', async () => {
    const forbidden = { name: 'delete_site', args: {} };

    expect(await ask(answering(callTools(help, forbidden)).call)).toEqual({
      ok: false,
      error: 'ai.tool_unknown',
    });
  });

  it('accepts the repaired question', async () => {
    const bad = callTools({ name: 'ask_clarification', args: { question: 'Qual?', options: [] } });

    const result = await ask(answering(bad, callTools(question)).call);

    expect(result.ok && result.answer.talk?.kind).toBe('ask_clarification');
  });

  it.each([
    ['a reason outside the list', { reason: 'too_hard', explanation: 'Não.' }],
    ['a step list that is too long', { reason: 'by_hand', explanation: 'x'.repeat(401) }],
  ])('refuses %s', async (_name, args) => {
    const bad = callTools({ name: 'cannot_do', args });

    expect(await ask(answering(bad, bad).call)).toEqual({ ok: false, error: 'ai.answer_invalid' });
  });

  it('still reads an answer stored before there was a talk field', () => {
    expect(assistAnswerSchema.parse({ calls: [], reply: 'Oi', limited: false }).talk).toBeNull();
  });
});

describe('a request that was already clarified', () => {
  const clarified = { question: 'O que tirar?', option: 'Só os valores' };
  const answered = (call: ModelCaller, message = 'Tira os preços') =>
    assist({ site, message, locale: 'pt-BR', clarified, call, store: ownKeyStore });

  it('carries the whole request, the question and the answer to the model', async () => {
    const model = answering(callTools(title));

    await answered(model.call, 'a'.repeat(500));

    expect(model.requests[0]?.contents[0]?.parts.at(-1)).toEqual({
      text: `Request: ${'a'.repeat(500)}\nYou asked about it: O que tirar?\nThe answer of the owner: Só os valores`,
    });
  });

  it('cannot be asked about a second time', async () => {
    const model = answering(callTools(question));

    expect(await answered(model.call)).toEqual({ ok: false, error: 'ai.tool_unknown' });
    expect(model.requests[0]?.tools.map((tool) => tool.name)).not.toContain('ask_clarification');
  });

  it.each([
    ['a long question', { ...clarified, question: 'x'.repeat(201) }],
    ['a long option', { ...clarified, option: 'x'.repeat(81) }],
    ['an empty option', { ...clarified, option: ' ' }],
    ['markup', { ...clarified, option: '<b>x</b>' }],
    ['an extra field', { ...clarified, role: 'system' }],
  ])('refuses %s', (_name, value) => {
    expect(clarifiedSchema.safeParse(value).success).toBe(false);
  });
});

describe('intent of an own style answer', () => {
  it('explains what a style cannot have instead of making something else', async () => {
    const result = await ask(answering(callTools(no)).call, 'buttons');

    expect(result.ok && intentOf(result.answer)).toBe('unsupported');
  });

  it('refuses a tool that was not offered there', async () => {
    expect(await ask(answering(callTools(help)).call, 'buttons')).toEqual({
      ok: false,
      error: 'ai.tool_unknown',
    });
  });
});

const plan = {
  trade: 'restaurant',
  offer: 'pães',
  audience: 'vizinhos',
  tone: 'simples',
  language: 'pt-BR',
  mood: 'quente',
  mustHave: ['encomendas'],
  mustAvoid: ['preços'],
  apps: ['whatsapp'],
  sections: ['hero', 'faq', 'cta'],
};
const heroTitle = {
  name: 'update_text',
  args: { sectionId: HERO, field: 'title', value: 'Pão de verdade' },
};

describe('intent on the start screen', () => {
  it('returns the plan with the page and never applies it as a change', async () => {
    const result = await build(
      answering(callTools({ name: 'plan_page', args: plan }, heroTitle)).call,
    );

    expect(result).toMatchObject({ ok: true, brief: plan });
    expect(result.ok && result.site.sections[0]?.content).toMatchObject({
      title: 'Pão de verdade',
    });
  });

  it('builds the page without a plan or with a broken one', async () => {
    for (const args of [{}, { ...plan, trade: 'casino' }]) {
      const result = await build(answering(callTools({ name: 'plan_page', args }, heroTitle)).call);
      expect(result).toMatchObject({ ok: true, brief: null });
    }
  });

  it.each([
    ['unclear', 'ai.description_unclear'],
    ['unsupported', 'ai.request_unsupported'],
  ])('stops with a code when the description is %s', async (reason, error) => {
    const model = answering(callTools({ name: 'stop_page', args: { reason } }));

    expect(await build(model.call)).toEqual({ ok: false, error });
    expect(model.requests).toHaveLength(1);
  });

  it('builds when the model both stops and builds', async () => {
    const stop = { name: 'stop_page', args: { reason: 'unclear' } };

    expect((await build(answering(callTools(stop, heroTitle)).call)).ok).toBe(true);
  });

  it.each(['set_meta', 'set_theme'])('stops when only %s came with the stop', async (name) => {
    const args = name === 'set_meta' ? { title: 'Site' } : { energy: 10 };
    const stop = { name: 'stop_page', args: { reason: 'unclear' } };

    expect(await build(answering(callTools(stop, { name, args })).call)).toEqual({
      ok: false,
      error: 'ai.description_unclear',
    });
  });

  it('asks for the page when the plan came alone, and builds the repaired answer', async () => {
    const call = { name: 'plan_page', args: plan };
    const model = answering(callTools(call), callTools(call, heroTitle));

    const result = await build(model.call);

    expect(result).toMatchObject({ ok: true, brief: plan });
    expect(model.requests).toHaveLength(2);
    expect(model.requests[1]?.system).toContain('plan_page came alone: send the plan and every');
    expect(model.requests[1]?.system).not.toContain('no tool was called');
  });

  it('does not take a plan alone, or a chat tool, for a page', async () => {
    const alone = callTools({ name: 'plan_page', args: plan });

    expect(await build(answering(alone, alone).call)).toEqual({
      ok: false,
      error: 'ai.answer_invalid',
    });
    expect(await build(answering(callTools(help, heroTitle)).call)).toEqual({
      ok: false,
      error: 'ai.answer_invalid',
    });
  });
});
