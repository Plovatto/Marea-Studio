import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChangeSlug } from './send-address.ts';
import { ChangeAddress, sendAddress } from './index.ts';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const open = async (change: ChangeSlug) => {
  const user = userEvent.setup();
  render(<ChangeAddress locale="pt-BR" slug="loja" change={change} />);
  await user.click(screen.getByRole('button', { name: 'Trocar endereço' }));
  return user;
};

const submitNova = async (change: ChangeSlug) => {
  const user = await open(change);

  await user.clear(field());
  await user.type(field(), 'nova{Enter}');
  return user;
};

const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Endereço do site' });

describe('change address', () => {
  it('saves the typed address in lower case, shows it and announces it', async () => {
    const change = vi.fn<ChangeSlug>((slug) => Promise.resolve({ type: 'changed', slug }));
    const user = await open(change);

    const hint = document.getElementById(field().getAttribute('aria-describedby') ?? '');
    expect(hint?.textContent).toMatch(/uma vez a cada 30 dias/);
    await user.clear(field());
    await user.type(field(), 'Nova-Loja{Enter}');

    expect(change).toHaveBeenCalledExactlyOnceWith('nova-loja');
    expect(screen.getByText('nova-loja.plovatto.dev')).toBeTruthy();
    expect(screen.getByText(/Endereço trocado/).closest('[aria-live]')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Trocar endereço' }));
  });

  it('does not send an invalid or reserved address', async () => {
    const change = vi.fn<ChangeSlug>();
    const user = await open(change);

    await user.clear(field());
    await user.type(field(), 'ab{Enter}');
    expect(screen.getByText(/Use de 3 a 32 letras/)).toBeTruthy();
    await user.clear(field());
    await user.type(field(), 'admin{Enter}');
    expect(screen.getByText('Este endereço é reservado. Escolha outro.')).toBeTruthy();

    expect(change).not.toHaveBeenCalled();
  });

  it('shows how many days remain when the change is too soon', async () => {
    const change = vi.fn<ChangeSlug>(() =>
      Promise.resolve({ type: 'refused', error: 'slug.change_too_soon', params: { days: 12 } }),
    );
    await submitNova(change);

    expect(screen.getByRole('alert').textContent).toMatch(/próxima troca: 12\./);
    expect(field().getAttribute('aria-describedby')?.split(' ')).toHaveLength(2);
    expect(field().value).toBe('nova');
  });

  it('offers a new sign-in when the session is too old', async () => {
    const change = vi.fn<ChangeSlug>(() => Promise.resolve({ type: 'signedOut' }));
    await submitNova(change);

    expect(screen.getByRole('alert').textContent).toMatch(/entre de novo para trocar o endereço/);
    expect(screen.getByRole('link', { name: 'Entrar de novo' }).getAttribute('href')).toBe(
      '/entrar?reauth=1',
    );
  });
});

describe('sendAddress', () => {
  const answer = (status: number, body: object) => new Response(JSON.stringify(body), { status });

  it('posts the address and reads the saved one', async () => {
    const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValue(answer(200, { slug: 'nova' }));

    await expect(sendAddress('/editar/x/endereco')('nova')).resolves.toEqual({
      type: 'changed',
      slug: 'nova',
    });
    expect(fetcher.mock.calls[0]?.[1]?.body).toBe('{"slug":"nova"}');
  });

  it('passes the refusal and its numbers on', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      answer(429, { error: 'slug.change_too_soon', params: { days: 3 } }),
    );

    await expect(sendAddress('/editar/x/endereco')('nova')).resolves.toEqual({
      type: 'refused',
      error: 'slug.change_too_soon',
      params: { days: 3 },
    });
  });
});
