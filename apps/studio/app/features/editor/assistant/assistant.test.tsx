import type { Talk } from '@marea/ai/browser';
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { Assist } from './assist.ts';
import { open, site } from '../render-editor.tsx';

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

const called = (assist: Mock<Assist>, times: number) =>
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

  const question: Talk = {
    kind: 'ask_clarification',
    question: 'O que tirar?',
    options: ['A seção', 'Só os valores'],
  };
  const picked = { question: 'O que tirar?', option: 'Só os valores' };
  const box = () => screen.getByLabelText<HTMLTextAreaElement>('O que você quer mudar?');
  const pickOption = async (user: User) => {
    await user.click(await screen.findByRole('button', { name: 'Só os valores' }, WAIT));
  };

  it('sends the picked answer in its own field, with the whole first request', async () => {
    const assist = vi
      .fn<Assist>()
      .mockResolvedValueOnce(answer([], null, question))
      .mockResolvedValueOnce(answer(['Primeiro']));
    const user = open({ assist });
    await user.click(screen.getByRole('tab', { name: 'Assistente' }));
    await user.click(box());
    await user.paste('a'.repeat(500));
    await user.click(button('Enviar'));
    await announced('O que tirar?');

    await pickOption(user);

    await announced('Mudanças aplicadas: 1');
    expect(assist.mock.calls[1]?.[0]).toMatchObject({
      message: 'a'.repeat(500),
      clarified: picked,
    });
    expect(assist.mock.calls[0]?.[0]).not.toHaveProperty('clarified');
    expect(assist.mock.calls[1]?.[0].requestId).not.toBe(assist.mock.calls[0]?.[0].requestId);
    expect(screen.queryByRole('group', { name: 'Escolha uma resposta' })).toBeNull();
    expect(box().value).toBe('');
  });

  it.each(['the option', 'Send'])(
    'repeats the same request with the picked answer when %s is pressed after a network failure',
    async (way) => {
      const assist = vi
        .fn<Assist>()
        .mockResolvedValueOnce(answer([], null, question))
        .mockResolvedValueOnce({ type: 'refused', error: 'error.unexpected', unanswered: true })
        .mockResolvedValueOnce(answer(['Primeiro']));
      const user = await ask(assist);
      await pickOption(user);
      await announced('Algo deu errado');
      expect(box().value).toBe('Mude o título');

      if (way === 'Send') await user.click(button('Enviar'));
      else await pickOption(user);

      await announced('Mudanças aplicadas: 1');
      expect(assist.mock.calls[2]?.[0]).toEqual(assist.mock.calls[1]?.[0]);
      expect(assist.mock.calls[2]?.[0].clarified).toEqual(picked);
    },
  );

  it('keeps what was typed while the question was open', async () => {
    const assist = vi
      .fn<Assist>()
      .mockResolvedValueOnce(answer([], null, question))
      .mockResolvedValueOnce(answer(['Primeiro']));
    const user = await ask(assist);
    await announced('O que tirar?');
    await user.clear(box());
    await user.type(box(), 'Outra ideia');

    await pickOption(user);

    await announced('Mudanças aplicadas: 1');
    expect(assist.mock.calls[1]?.[0].message).toBe('Mude o título');
    expect(box().value).toBe('Outra ideia');
  });

  it('drops the picked answer when another request is sent', async () => {
    const assist = vi
      .fn<Assist>()
      .mockResolvedValueOnce(answer([], null, question))
      .mockResolvedValueOnce({ type: 'refused', error: 'ai.unavailable' })
      .mockResolvedValue(answer(['Primeiro']));
    const user = await ask(assist);
    await pickOption(user);
    await announced('O que tirar?');
    await called(assist, 2);
    await user.clear(box());
    await user.type(box(), 'Outra ideia');

    await user.click(button('Enviar'));

    await called(assist, 3);
    expect(assist.mock.calls[2]?.[0]).not.toHaveProperty('clarified');
  });

  it('shows the cost of an answer next to the options', async () => {
    await ask(() => Promise.resolve(answer([], null, question)));
    await announced('O que tirar?');

    expect(screen.getAllByText('Créditos por pedido: 1')).toHaveLength(2);
  });

  it('says why a request cannot be done', async () => {
    const talk: Talk = {
      kind: 'cannot_do',
      reason: 'custom_code',
      explanation: 'O mais perto é o app de WhatsApp.',
    };
    await ask(() => Promise.resolve(answer([], null, talk)));

    await announced(
      'A página não mudou. O Marea Studio não aceita códigos nem conteúdo incorporado de outros sites. O mais perto',
    );
    expect(leftPanel().getByText(/não aceita códigos/)).toBeTruthy();
    expect(screen.getByText('O mais perto é o app de WhatsApp.')).toBeTruthy();
  });

  it('counts the changes when only a part cannot be done', async () => {
    const talk: Talk = { kind: 'cannot_do', reason: 'by_hand', explanation: 'A foto é à mão.' };
    await ask(() => Promise.resolve(answer(['Primeiro'], null, talk)));

    await announced('Mudanças aplicadas: 1. Isso você faz à mão no editor. A foto é à mão.');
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

describe('editor assistant with styles', () => {
  const effect = (id: string) => ({
    name: 'apply_effect',
    args: { sectionId: HERO, effect: id, intensity: 'medium' },
  });

  const effects = (...ids: string[]) => ({
    type: 'ok' as const,
    status: 200,
    body: {
      calls: ids.map(effect),
      reply: null,
      limited: false,
      talk: null,
      usage: { used: 19, quota: 30 },
    },
  });

  async function askRedesign(assist: Assist) {
    const user = open({ assist });
    await user.click(screen.getByRole('tab', { name: 'Assistente' }));
    await user.click(screen.getByRole('checkbox', { name: /Refazer o visual inteiro/ }));
    expect(screen.getByText('Créditos por pedido: 3')).toBeTruthy();
    await user.type(screen.getByLabelText('O que você quer mudar?'), 'Deixe tudo mais elegante');
    await user.click(button('Enviar'));
  }

  it('weighs a redesign higher and sends it with the request', async () => {
    const assist = vi.fn<Assist>(() => Promise.resolve(answer(['Novo'])));

    await askRedesign(assist);

    await called(assist, 1);
    expect(assist.mock.calls[0]?.[0]).toMatchObject({ depth: 'redesign' });
  });

  it('sends no depth for a small change', async () => {
    const assist = vi.fn<Assist>(() => Promise.resolve(answer(['Novo'])));

    await ask(assist);

    await called(assist, 1);
    expect(assist.mock.calls[0]?.[0]).not.toHaveProperty('depth');
  });

  it('tells which parts an effect replaced from an earlier answer, and undoes it at once', async () => {
    const assist = vi
      .fn<Assist>()
      .mockResolvedValueOnce(effects('btn-neon'))
      .mockResolvedValueOnce(effects('btn-sheen'));
    const user = await ask(assist);
    await screen.findByRole('button', { name: 'Desfazer tudo' }, WAIT);
    await vi.waitFor(() => {
      expect(button('Enviar').getAttribute('aria-disabled')).not.toBe('true');
    }, WAIT);

    await user.type(screen.getByLabelText('O que você quer mudar?'), 'Outro botão');
    await user.click(button('Enviar'));

    const notes = await screen.findAllByText(/trocou o estilo que já existia em: Botões/, {}, WAIT);
    expect(notes.length).toBeGreaterThan(0);
    await user.click(await screen.findByRole('button', { name: 'Desfazer tudo' }, WAIT));
    expect(screen.queryAllByText(/trocou o estilo que já existia/)).toEqual([]);
  }, 30_000);

  it('says nothing about parts that the same answer made', async () => {
    await ask(() => Promise.resolve(effects('btn-neon', 'btn-sheen')));

    await listed(2, 2);
    await screen.findByRole('button', { name: 'Desfazer tudo' }, WAIT);
    expect(screen.queryAllByText(/trocou o estilo que já existia/)).toEqual([]);
  }, 20_000);

  it('goes back to a small change after an answer', async () => {
    await askRedesign(() => Promise.resolve(answer(['Novo'])));

    await screen.findByRole('button', { name: 'Desfazer tudo' }, WAIT);

    expect(
      screen.getByRole<HTMLInputElement>('checkbox', { name: /Refazer o visual/ }).checked,
    ).toBe(false);
    expect(screen.getByText('Créditos por pedido: 1')).toBeTruthy();
  });
});
