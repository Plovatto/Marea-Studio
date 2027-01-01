import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SignOutEverywhereForm, sendSignOut } from './index.ts';
import type { SignOut } from './send-sign-out.ts';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const BUTTON = 'Sair de todos os dispositivos';
const GENERIC = 'Algo deu errado. Tente de novo.';
const EXPIRED = 'Sua sessão expirou. Recarregue para entrar de novo.';
const FORBIDDEN = 'Este pedido não foi permitido.';

const open = (signOut: SignOut) => {
  const onDone = vi.fn();
  render(
    <SignOutEverywhereForm locale="pt-BR" action="/sair/todos" signOut={signOut} onDone={onDone} />,
  );
  return { onDone, user: userEvent.setup() };
};

const stubFetch = (answer: () => Promise<Response>) => {
  const fetcher = vi.fn(answer);
  vi.stubGlobal('fetch', fetcher);
  return fetcher;
};

const answering = (body: BodyInit, status: number) => () =>
  Promise.resolve(new Response(body, { status }));

const redirected = () =>
  Promise.resolve(Object.defineProperty(new Response(null), 'type', { value: 'opaqueredirect' }));

const submit = async () => {
  const { onDone, user } = open(sendSignOut('/sair/todos'));
  await user.click(screen.getByRole('button', { name: BUTTON }));
  return onDone;
};

describe('sign out everywhere', () => {
  it('keeps the form action for use without scripts', () => {
    open(() => Promise.resolve({ type: 'done' }));

    const form = screen.getByRole('button', { name: BUTTON }).closest('form');
    expect(form?.getAttribute('action')).toBe('/sair/todos');
    expect(form?.getAttribute('method')).toBe('post');
  });

  it('posts JSON without following redirects and finishes on a revoked answer', async () => {
    const fetcher = stubFetch(answering('{"status":"revoked"}', 200));

    const onDone = await submit();

    expect(fetcher).toHaveBeenCalledExactlyOnceWith('/sair/todos', {
      method: 'POST',
      redirect: 'manual',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    });
    expect(onDone).toHaveBeenCalledOnce();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows the expired session notice, not success, when the server redirects', async () => {
    stubFetch(redirected);

    const onDone = await submit();

    expect((await screen.findByRole('alert')).textContent).toBe(EXPIRED);
    expect(onDone).not.toHaveBeenCalled();
  });

  it('shows the translated message for a known code', async () => {
    stubFetch(answering('{"error":"request.forbidden"}', 403));

    const onDone = await submit();

    expect((await screen.findByRole('alert')).textContent).toBe(FORBIDDEN);
    expect(onDone).not.toHaveBeenCalled();
  });

  it.each([
    ['an unknown code', answering('{"error":"not.a.code"}', 500)],
    ['a malformed body', answering('<html>oops</html>', 500)],
    ['an ok answer with another body', answering('{"status":"other"}', 200)],
    ['a network failure', () => Promise.reject(new TypeError('offline'))],
  ])('shows the generic message for %s', async (_name, answer) => {
    stubFetch(answer);

    const onDone = await submit();

    expect((await screen.findByRole('alert')).textContent).toBe(GENERIC);
    expect(onDone).not.toHaveBeenCalled();
  });

  it('disables the button while the request is pending', async () => {
    let finish: () => void = () => undefined;
    const signOut = vi.fn<SignOut>(
      () =>
        new Promise((resolve) => {
          finish = () => {
            resolve({ type: 'done' });
          };
        }),
    );
    const { onDone, user } = open(signOut);

    await user.click(screen.getByRole('button', { name: BUTTON }));
    expect(screen.getByRole<HTMLButtonElement>('button', { name: BUTTON }).disabled).toBe(true);
    expect(onDone).not.toHaveBeenCalled();

    await act(async () => {
      finish();
      await Promise.resolve();
    });
    expect(onDone).toHaveBeenCalledOnce();
  });

  it('renders the message as text and lets the user retry', async () => {
    const signOut = vi
      .fn<SignOut>()
      .mockResolvedValueOnce({ type: 'refused', error: 'error.unexpected' })
      .mockResolvedValueOnce({ type: 'done' });
    const { onDone, user } = open(signOut);

    await user.click(screen.getByRole('button', { name: BUTTON }));
    const alert = await screen.findByRole('alert');
    expect(alert.children).toHaveLength(0);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: BUTTON }).disabled).toBe(false);

    await user.click(screen.getByRole('button', { name: BUTTON }));
    expect(onDone).toHaveBeenCalledOnce();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
