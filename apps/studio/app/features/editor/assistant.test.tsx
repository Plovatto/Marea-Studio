import type { Talk } from '@marea/ai/browser';
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Assist } from './assist.ts';
import { open, site } from './render-editor.tsx';

const WAIT = { timeout: 4000 };
const HERO = site.sections[0]?.id ?? '';

const answer = (titles: string[], reply: string | null = null, talk: Talk | null = null) => ({
  type: 'ok' as const,
  status: 200,
  body: {
    calls: titles.map((value) => ({
      name: 'update_text',
      args: { sectionId: HERO, field: 'title', value },
    })),
    reply,
    limited: false,
    talk,
    usage: { used: 19, quota: 30 },
  },
});

type User = ReturnType<typeof open>;

async function ask(assist: Assist) {
  const user = open({ assist });
  await user.click(screen.getByRole('tab', { name: 'Assistente' }));
  await user.type(screen.getByLabelText('O que você quer mudar?'), 'Mude o título');
  await user.click(screen.getByRole('button', { name: 'Enviar' }));
  return user;
}

const canvas = () => within(screen.getByTestId('canvas'));
const announcement = () => document.querySelector('p[aria-live="polite"].sr-only')?.textContent;
const step = (number: number, total: number) => `Passo ${String(number)} de ${String(total)}`;

const listed = (number: number, total: number) =>
  screen.findByText(new RegExp(step(number, total)), { selector: 'li' }, WAIT);

async function askForTwoSteps() {
  const user = await ask(() => Promise.resolve(answer(['Primeiro', 'Segundo'])));
  await listed(1, 2);
  return user;
}

const leftPanel = () => within(document.getElementById('left-panel') ?? document.body);
const hideButtons = () => leftPanel().getAllByRole('button', { name: 'Ocultar' });
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });

async function hideASection(user: User) {
  await user.click(screen.getByRole('tab', { name: 'Página' }));
  const before = hideButtons().length;
  await user.click(hideButtons()[1] ?? document.body);
  return before - 1;
}

const announced = (text: string) =>
  vi.waitFor(() => {
    expect(announcement()).toContain(text);
  }, WAIT);

function heldAnswer() {
  const held: { release: (titles: string[]) => void } = { release: () => undefined };
  const assist = vi.fn<Assist>(
    () =>
      new Promise((resolve) => {
        held.release = (titles) => {
          resolve(answer(titles));
        };
      }),
  );
  return { assist, held };
}

const called = (assist: ReturnType<typeof heldAnswer>['assist'], times: number) =>
  vi.waitFor(() => {
    expect(assist).toHaveBeenCalledTimes(times);
  });

afterEach(cleanup);

describe('editor assistant', () => {
  it('shows the credit weight before the request', async () => {
    const user = open();

    await user.click(screen.getByRole('tab', { name: 'Assistente' }));

    expect(screen.getByText('Créditos por pedido: 1')).toBeTruthy();
    const link = screen.getByRole('link', { name: /créditos: 10/ });
    expect(link.getAttribute('href')).toBe('/editar/site-1/comecar');
  });

  it('applies and announces each step, then undoes all of them at once', async () => {
    const user = await askForTwoSteps();

    expect(announcement()).toContain(step(1, 2));
    expect(canvas().getByText('Primeiro')).toBeTruthy();
    await listed(2, 2);
    const undoAll = await screen.findByRole('button', { name: 'Desfazer tudo' }, WAIT);
    expect(announcement()).toContain('Mudanças aplicadas: 2');
    expect(screen.getByText('IA de hoje: 19 de 30')).toBeTruthy();

    await user.click(undoAll);

    expect(canvas().queryByText('Segundo')).toBeNull();
    expect(canvas().queryByText('Primeiro')).toBeNull();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Desfazer' }).disabled).toBe(true);
    expect(announcement()).toContain('desfeitas');
  });

  it('keeps only whole applied steps when cancelled during a run', async () => {
    const user = await askForTwoSteps();
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    await new Promise((resolve) => setTimeout(resolve, 1600));

    expect(canvas().getByText('Primeiro')).toBeTruthy();
    expect(canvas().queryByText('Segundo')).toBeNull();
    expect(announcement()).toContain('Cancelado. Mudanças aplicadas: 1');
    expect(document.activeElement).toBe(screen.getByLabelText('O que você quer mudar?'));
  });

  it('changes nothing when cancelled while waiting and replays the same request', async () => {
    const assist = vi.fn<Assist>(() => new Promise(() => undefined));

    const user = await ask(assist);
    await vi.waitFor(() => {
      expect(assist).toHaveBeenCalledTimes(1);
    });
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    await user.click(screen.getByRole('button', { name: 'Enviar' }));

    await vi.waitFor(() => {
      expect(assist).toHaveBeenCalledTimes(2);
    });
    expect(assist.mock.calls[1]?.[0].requestId).toBe(assist.mock.calls[0]?.[0].requestId);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Desfazer' }).disabled).toBe(true);
  });

  it('applies the answer to the page as edited while waiting', async () => {
    const { assist, held } = heldAnswer();
    const user = await ask(assist);
    await called(assist, 1);
    const left = await hideASection(user);

    held.release(['Primeiro']);

    await announced('Mudanças aplicadas: 1');
    expect(canvas().getByText('Primeiro')).toBeTruthy();
    expect(hideButtons()).toHaveLength(left);
  });

  it('stops on an edit between steps and still undoes the applied steps as one', async () => {
    const user = await ask(() => Promise.resolve(answer(['Primeiro', 'Segundo', 'Terceiro'])));
    await listed(2, 3);
    await hideASection(user);

    await announced('Parado porque a página mudou. Mudanças aplicadas: 2');
    expect(canvas().queryByText('Terceiro')).toBeNull();
    await user.click(button('Desfazer'));
    expect(canvas().getByText('Segundo')).toBeTruthy();
    await user.click(button('Desfazer'));

    expect(canvas().queryByText('Segundo')).toBeNull();
    expect(canvas().queryByText('Primeiro')).toBeNull();
    expect(button('Desfazer').disabled).toBe(true);
  });

  it('stops when a step is undone by hand between steps', async () => {
    const user = await askForTwoSteps();
    await user.click(button('Desfazer'));

    await announced('Parado porque a página mudou. Mudanças aplicadas: 1');
    expect(canvas().queryByText('Primeiro')).toBeNull();
    expect(canvas().queryByText('Segundo')).toBeNull();
    await user.click(button('Refazer'));

    expect(canvas().getByText('Primeiro')).toBeTruthy();
  });

  it('keeps the request id of an answer cancelled before any step', async () => {
    const { assist, held } = heldAnswer();
    const user = await ask(assist);
    await called(assist, 1);
    held.release(['Primeiro']);
    await user.click(button('Cancelar'));
    await user.click(button('Enviar'));

    await called(assist, 2);
    expect(assist.mock.calls[1]?.[0].requestId).toBe(assist.mock.calls[0]?.[0].requestId);
  });

  it('announces the busy status again when Send is pressed during a run', async () => {
    const { assist } = heldAnswer();
    const user = await ask(assist);
    await called(assist, 1);
    const before = announcement();

    await user.click(button('Enviar'));

    expect(announcement()).not.toBe(before);
    expect(announcement()).toContain('Pedindo à IA');
    expect(assist).toHaveBeenCalledTimes(1);
  });

  it('shows the steps of a help answer and leaves the page as it is', async () => {
    const talk: Talk = {
      kind: 'answer_help',
      answer: 'Fica no topo da tela.',
      steps: ['Clique em "Publicar"', 'Copie o endereço'],
    };
    await ask(() => Promise.resolve(answer([], null, talk)));

    await announced('A página não mudou. Fica no topo da tela. Clique em "Publicar"');
    expect(leftPanel().getAllByRole('listitem')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Desfazer tudo' })).toBeNull();
    expect(button('Desfazer').disabled).toBe(true);
  });

  it('shows markup from the model as plain text', async () => {
    const talk: Talk = { kind: 'answer_help', answer: 'a <img src=x> b', steps: [] };
    await ask(() => Promise.resolve(answer([], null, talk)));

    expect(await screen.findByText('a <img src=x> b', { selector: 'p' }, WAIT)).toBeTruthy();
  });

  it('sends the picked answer together with the first request', async () => {
    const talk: Talk = {
      kind: 'ask_clarification',
      question: 'O que tirar?',
      options: ['A seção', 'Só os valores'],
    };
    const assist = vi
      .fn<Assist>()
      .mockResolvedValueOnce(answer([], null, talk))
      .mockResolvedValueOnce(answer(['Primeiro']));
    const user = await ask(assist);
    await announced('O que tirar?');
    const options = within(screen.getByRole('group', { name: 'Escolha uma resposta' }));

    await user.click(options.getByRole('button', { name: 'Só os valores' }));

    await announced('Mudanças aplicadas: 1');
    expect(assist.mock.calls[1]?.[0].message).toBe('Mude o título O que tirar? Só os valores');
    expect(assist.mock.calls[1]?.[0].requestId).not.toBe(assist.mock.calls[0]?.[0].requestId);
    expect(screen.queryByRole('group', { name: 'Escolha uma resposta' })).toBeNull();
  });

  it('keeps a long request inside the limit when an answer is picked', async () => {
    const talk: Talk = { kind: 'ask_clarification', question: 'Qual?', options: ['Um', 'Dois'] };
    const assist = vi.fn<Assist>().mockResolvedValue(answer([], null, talk));
    const user = open({ assist });
    await user.click(screen.getByRole('tab', { name: 'Assistente' }));
    await user.click(screen.getByLabelText('O que você quer mudar?'));
    await user.paste('a'.repeat(500));
    await user.click(button('Enviar'));

    await user.click(await screen.findByRole('button', { name: 'Dois' }, WAIT));

    await called(assist, 2);
    const sent = assist.mock.calls[1]?.[0].message ?? '';
    expect(sent).toHaveLength(500);
    expect(sent.endsWith('a Qual? Dois')).toBe(true);
  });

  it('says why a request cannot be done', async () => {
    const talk: Talk = {
      kind: 'cannot_do',
      reason: 'custom_code',
      explanation: 'O mais perto é o app de WhatsApp.',
    };
    await ask(() => Promise.resolve(answer([], null, talk)));

    await announced('Não dá para fazer este pedido por aqui');
    expect(screen.getByText(/não aceita códigos/)).toBeTruthy();
    expect(screen.getByText('O mais perto é o app de WhatsApp.')).toBeTruthy();
  });

  it('counts the changes when only a part cannot be done', async () => {
    const talk: Talk = { kind: 'cannot_do', reason: 'by_hand', explanation: 'A foto é à mão.' };
    await ask(() => Promise.resolve(answer(['Primeiro'], null, talk)));

    await announced('Mudanças aplicadas: 1. A foto é à mão.');
    expect(canvas().getByText('Primeiro')).toBeTruthy();
  });

  it('updates the credit meter from a refusal', async () => {
    await ask(() =>
      Promise.resolve({
        type: 'refused',
        error: 'ai.quota_reached',
        params: { used: 30, quota: 30 },
      }),
    );

    expect(await screen.findByText(/IA de hoje: 30 de 30/)).toBeTruthy();
  });

  it.each(['ai.quota_reached', 'ai.exhausted'] as const)(
    'offers the own key when the answer is %s',
    async (error) => {
      await ask(() => Promise.resolve({ type: 'refused', error }));

      const links = await screen.findAllByRole('link', { name: /Conecte sua chave/ });
      expect(links.map((link) => link.getAttribute('href'))).toContain('/ia/chave');
    },
  );

  it('keeps a single link to the own key when the refusal spends the meter', async () => {
    await ask(() =>
      Promise.resolve({
        type: 'refused',
        error: 'ai.quota_reached',
        params: { used: 30, quota: 30 },
      }),
    );

    await screen.findByText(/IA de hoje: 30 de 30/);
    const links = screen.getAllByRole('link', { name: /Conecte sua chave/ });
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/ia/chave']);
  });

  it('does not offer the own key for a short wait', async () => {
    await ask(() => Promise.resolve({ type: 'refused', error: 'request.rate_limited' }));

    await announced('Muitos pedidos');
    expect(screen.queryByRole('link', { name: /Conecte sua chave/ })).toBeNull();
  });

  it('skips a refused step and says why', async () => {
    const bad = { name: 'run_script', args: {} };
    const good = answer(['Primeiro']);
    const assist: Assist = () =>
      Promise.resolve({ ...good, body: { ...good.body, calls: [bad, ...good.body.calls] } });

    await ask(assist);

    expect(
      await screen.findByText(/Passo 1 de 2 ignorado: ação desconhecida/, undefined, WAIT),
    ).toBeTruthy();
    await listed(2, 2);
    expect(canvas().getByText('Primeiro')).toBeTruthy();
  });

  it('announces a refusal and the missing charge', async () => {
    const assist: Assist = () =>
      Promise.resolve({ type: 'refused', error: 'ai.unavailable', params: { refunded: 1 } });

    await ask(assist);

    expect(await screen.findByText('Nenhum crédito foi gasto.')).toBeTruthy();
    expect(announcement()).toContain('Nenhum crédito foi gasto.');
    expect(screen.queryByRole('button', { name: 'Desfazer tudo' })).toBeNull();
  });
});
