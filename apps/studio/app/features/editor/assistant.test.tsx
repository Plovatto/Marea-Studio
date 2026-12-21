import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Assist } from './assist.ts';
import { open, site } from './render-editor.tsx';

const WAIT = { timeout: 4000 };
const HERO = site.sections[0]?.id ?? '';

const answer = (titles: string[], reply: string | null = null) => ({
  type: 'ok' as const,
  status: 200,
  body: {
    calls: titles.map((value) => ({
      name: 'update_text',
      args: { sectionId: HERO, field: 'title', value },
    })),
    reply,
    limited: false,
    usage: { used: 19, quota: 30 },
  },
});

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
