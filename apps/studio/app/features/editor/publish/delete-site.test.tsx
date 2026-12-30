import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DeleteSite } from './publish.ts';
import { open } from '../render-editor.tsx';

afterEach(cleanup);

const ask = () => screen.getByRole('button', { name: 'Apagar site' });
const field = () => screen.getByRole('textbox', { name: /Digite o nome ou o endereço/ });
const confirm = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Apagar para sempre' });

async function submit(user: ReturnType<typeof open>) {
  await user.click(ask());
  await user.type(field(), 'loja');
  await user.click(confirm());
}

describe('delete site button', () => {
  it('is there before the first publication and asks before doing anything', async () => {
    const deleteSite = vi.fn<DeleteSite>();
    const user = open({ publication: 'never', deleteSite });

    await user.click(ask());

    expect(screen.getByRole('group', { name: 'Apagar site' })).toBeTruthy();
    expect(screen.getByText(/reservado por 15 dias/)).toBeTruthy();
    expect(document.activeElement).toBe(field());
    expect(deleteSite).not.toHaveBeenCalled();
  });

  it('is cancelled with Escape, clears the text and gives the focus back', async () => {
    const deleteSite = vi.fn<DeleteSite>();
    const user = open({ deleteSite });

    await user.click(ask());
    await user.type(field(), 'Loja');
    await user.keyboard('{Escape}');

    expect(deleteSite).not.toHaveBeenCalled();
    expect(screen.queryByRole('group', { name: 'Apagar site' })).toBeNull();
    expect(document.activeElement).toBe(ask());
    await user.click(ask());
    expect((field() as HTMLInputElement).value).toBe('');
  });

  it('is cancelled with the cancel button', async () => {
    const deleteSite = vi.fn<DeleteSite>();
    const user = open({ deleteSite });

    await user.click(ask());
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(deleteSite).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(ask());
  });

  it.each(['Loja', ' loja ', 'loja.plovatto.dev', 'LOJA.PLOVATTO.DEV'])(
    'enables the confirmation once %j is typed',
    async (typed) => {
      const user = open();

      await user.click(ask());
      expect(confirm().disabled).toBe(true);
      await user.type(field(), typed);

      expect(confirm().disabled).toBe(false);
    },
  );

  it.each(['Lo', 'loja2', 'plovatto.dev', '   '])('keeps it disabled for %j', async (typed) => {
    const deleteSite = vi.fn<DeleteSite>();
    const user = open({ deleteSite });

    await user.click(ask());
    await user.type(field(), typed);
    await user.click(confirm());

    expect(confirm().disabled).toBe(true);
    expect(deleteSite).not.toHaveBeenCalled();
  });

  it('sends the typed text, announces the result and leaves the editor', async () => {
    const deleteSite = vi.fn<DeleteSite>(() => Promise.resolve({ type: 'deleted' }));
    const onDeleted = vi.fn();
    const user = open({ deleteSite, onDeleted });

    await submit(user);

    expect(deleteSite).toHaveBeenCalledExactlyOnceWith('loja', false);
    expect(onDeleted).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Site apagado.').getAttribute('role')).toBe('status');
    expect(screen.queryByRole('button', { name: 'Apagar site' })).toBeNull();
  });

  it('shows why the server refused and stays open to retry', async () => {
    const deleteSite = vi
      .fn<DeleteSite>()
      .mockResolvedValueOnce({ type: 'refused', error: 'error.unexpected' })
      .mockResolvedValueOnce({ type: 'deleted' });
    const onDeleted = vi.fn();
    const user = open({ deleteSite, onDeleted });

    await submit(user);

    expect(screen.getByRole('alert')).toBeTruthy();
    expect(onDeleted).not.toHaveBeenCalled();
    expect((field() as HTMLInputElement).value).toBe('loja');
    await user.click(confirm());
    expect(onDeleted).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it.each([
    ['delete.daily_limit', { max: 20 }, 'Você já apagou 20 sites hoje.'],
    ['delete.incomplete', undefined, 'Ainda restam arquivos a remover.'],
    ['delete.confirmation_mismatch', undefined, 'não confere com o nome ou o endereço'],
  ] as const)('explains %s in the site language', async (error, params, text) => {
    const user = open({
      deleteSite: () => Promise.resolve({ type: 'refused', error, ...(params && { params }) }),
    });

    await submit(user);

    expect(screen.getByRole('alert').textContent).toContain(text);
  });

  it('tells a signed-out visitor to sign in again', async () => {
    const user = open({ deleteSite: () => Promise.resolve({ type: 'signedOut' }) });

    await submit(user);

    expect(screen.getByRole('alert').textContent).toContain('Sua sessão expirou');
  });
});

describe('delete site button with live subscribers', () => {
  const acknowledge = () =>
    screen.getByRole<HTMLInputElement>('checkbox', {
      name: /assinaturas ativas continuam sendo cobradas/,
    });

  it('warns, asks for an acknowledgement and then sends it', async () => {
    const deleteSite = vi
      .fn<DeleteSite>()
      .mockResolvedValueOnce({
        type: 'refused',
        error: 'delete.live_subscribers',
        params: { count: 3 },
      })
      .mockResolvedValueOnce({ type: 'deleted' });
    const user = open({ deleteSite });

    await submit(user);

    expect(screen.getByRole('alert').textContent).toMatch(/cobrança ativa: 3/);
    expect(confirm().disabled).toBe(true);
    await user.click(acknowledge());
    expect(confirm().disabled).toBe(false);
    await user.click(confirm());

    expect(deleteSite).toHaveBeenLastCalledWith('loja', true);
  });

  it('shows no acknowledgement when there is no warning', async () => {
    const user = open({ deleteSite: vi.fn<DeleteSite>() });

    await user.click(ask());

    expect(
      within(screen.getByRole('group', { name: 'Apagar site' })).queryByRole('checkbox'),
    ).toBeNull();
  });

  it('keeps the warning and the tick through a failed attempt and sends true on retry', async () => {
    const deleteSite = vi
      .fn<DeleteSite>()
      .mockResolvedValueOnce({
        type: 'refused',
        error: 'delete.live_subscribers',
        params: { count: 3 },
      })
      .mockResolvedValueOnce({ type: 'refused', error: 'domain.unavailable' })
      .mockResolvedValueOnce({ type: 'deleted' });
    const user = open({ deleteSite });

    await submit(user);
    await user.click(acknowledge());
    await user.click(confirm());
    expect(acknowledge().checked).toBe(true);
    expect(confirm().disabled).toBe(false);
    await user.click(confirm());

    expect(deleteSite.mock.calls).toEqual([
      ['loja', false],
      ['loja', true],
      ['loja', true],
    ]);
  });

  it('forgets the warning and the tick when cancelled', async () => {
    const deleteSite = vi.fn<DeleteSite>().mockResolvedValueOnce({
      type: 'refused',
      error: 'delete.live_subscribers',
      params: { count: 3 },
    });
    const user = open({ deleteSite });

    await submit(user);
    await user.click(acknowledge());
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    await user.click(ask());

    expect(
      within(screen.getByRole('group', { name: 'Apagar site' })).queryByRole('checkbox'),
    ).toBeNull();
  });
});
