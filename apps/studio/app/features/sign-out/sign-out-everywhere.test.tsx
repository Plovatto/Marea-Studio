import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SignOutEverywhereForm, sendSignOut } from './index.ts';
import type { SignOut } from './send-sign-out.ts';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const BUTTON = 'Sair de todos os dispositivos';

const open = (signOut: SignOut) => {
  const onDone = vi.fn();
  render(
    <SignOutEverywhereForm locale="pt-BR" action="/sair/todos" signOut={signOut} onDone={onDone} />,
  );
  return { onDone, user: userEvent.setup() };
};

const stubFetch = (answer: () => Promise<Response>) => {
  vi.stubGlobal('fetch', vi.fn(answer));
};

const refusedWith =
  (body: BodyInit, status = 500) =>
  () =>
    Promise.resolve(new Response(body, { status }));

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

  it('finishes when the server redirects', async () => {
    stubFetch(() =>
      Promise.resolve(
        Object.defineProperty(new Response(null), 'type', { value: 'opaqueredirect' }),
      ),
    );

    const onDone = await submit();

    expect(onDone).toHaveBeenCalledOnce();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows the translated message for a known code', async () => {
    stubFetch(refusedWith('{"error":"error.unexpected"}'));

    const onDone = await submit();

    expect((await screen.findByRole('alert')).textContent).toBeTruthy();
    expect(screen.getByRole('alert').textContent).not.toContain('error.unexpected');
    expect(onDone).not.toHaveBeenCalled();
  });

  it.each([
    ['an unknown code', refusedWith('{"error":"not.a.code"}')],
    ['a malformed body', refusedWith('<html>oops</html>')],
    ['a network failure', () => Promise.reject(new TypeError('offline'))],
  ])('shows the generic message for %s', async (_name, answer) => {
    stubFetch(answer);

    const onDone = await submit();

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).not.toContain('not.a.code');
    expect(alert.textContent).not.toContain('oops');
    expect(alert.textContent).not.toContain('offline');
    expect(onDone).not.toHaveBeenCalled();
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
