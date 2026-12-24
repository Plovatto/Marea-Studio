import { act } from '@testing-library/react';

export const SITE_ID = '0189aaaa-0000-7000-8000-0000000000c1';
export const STUDIO = 'https://marea-studio.plovatto.dev';
export const FRAME = `${STUDIO}/verificar/${SITE_ID}`;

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

export const requestOf = (fetcher: { mock: { calls: Parameters<typeof fetch>[] } }, call = 0) => {
  const [url, init] = fetcher.mock.calls[call] ?? [];
  return {
    url: url instanceof URL ? url.href : '',
    init,
    body: JSON.parse(typeof init?.body === 'string' ? init.body : '{}') as Record<string, unknown>,
  };
};
