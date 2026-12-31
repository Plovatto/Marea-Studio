import { renderSite, SubscribeFrame } from '@marea/blocks';
import type { Site } from '@marea/schema';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement } from 'react';
import { afterEach, beforeEach, expect, vi } from 'vitest';

export const SITE_ID = '0189aaaa-0000-7000-8000-0000000000c1';
export const STUDIO = 'https://marea-studio.plovatto.dev';
export const FRAME = `${STUDIO}/verificar/${SITE_ID}`;

export const SIMPLE_POST = {
  method: 'POST',
  credentials: 'omit',
  cache: 'no-store',
  headers: { 'content-type': 'text/plain;charset=UTF-8' },
} as const;

export const frameWindow = () => {
  const found = document.querySelector('iframe');
  if (!found?.contentWindow) throw new Error('no check frame');
  return found.contentWindow;
};

export const fromFrame = (data: unknown) => {
  act(() => {
    window.dispatchEvent(
      new MessageEvent('message', { data, origin: STUDIO, source: frameWindow() }),
    );
  });
};

export const giveToken = (token = 'token-1') => {
  fromFrame({ type: 'marea.check', token, siteId: SITE_ID });
};

export function expectTokenRenewed(
  submit: () => HTMLButtonElement,
  scope: Pick<typeof screen, 'getByText'> = screen,
) {
  fromFrame({ type: 'marea.check.reset' });

  expect(submit().disabled).toBe(true);
  expect(
    scope.getByText('A verificação de segurança expirou. Estamos fazendo outra.'),
  ).toBeTruthy();
  giveToken('token-2');

  expect(submit().disabled).toBe(false);
}

export type VisitUser = ReturnType<typeof userEvent.setup>;

export async function startVisit(
  open: () => void,
  focus: () => void,
  fill: (user: VisitUser) => Promise<void>,
) {
  const user = userEvent.setup();
  open();
  focus();
  giveToken('token-1');
  await fill(user);
  return user;
}

export const requestOf = (fetcher: { mock: { calls: Parameters<typeof fetch>[] } }, call = 0) => {
  const [url, init] = fetcher.mock.calls[call] ?? [];
  return {
    url: url instanceof URL ? url.href : '',
    init,
    body: JSON.parse(typeof init?.body === 'string' ? init.body : '{}') as Record<string, unknown>,
  };
};

export const renderOnPage = (
  target: Site,
  lang: Site['i18n']['main'],
  frame: string | null = FRAME,
) =>
  render(
    createElement(
      SubscribeFrame,
      { value: frame ?? undefined },
      renderSite(target, lang, undefined, undefined, false),
    ),
  );

export const answerWith = (body: unknown, status = 201) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

export function expectNoLiveForm() {
  expect(document.querySelector('form.mb-contact-form')).toBeNull();
  expect(document.querySelector('iframe')).toBeNull();
}

export async function expectAlert(text: string | undefined) {
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toBe(text);
  expect(document.activeElement).toBe(alert);
}

export function stubFetch() {
  const fetcher = vi.fn<typeof fetch>();
  beforeEach(() => {
    fetcher.mockReset();
    fetcher.mockImplementation(() => answerWith({ ok: true }));
    vi.stubGlobal('fetch', fetcher);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  return fetcher;
}
