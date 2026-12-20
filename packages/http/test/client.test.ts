import { describe, expect, it, vi } from 'vitest';
import { createHttpClient } from '../src/index.ts';

const fetcher = vi.fn(() => Promise.resolve(new Response('ok')));
const request = createHttpClient(['api.resend.com'], fetcher);

describe('outbound http client', () => {
  it('calls an allowed host without following redirects', async () => {
    await request('https://api.resend.com/emails', { method: 'POST' });

    expect(fetcher).toHaveBeenLastCalledWith(
      new URL('https://api.resend.com/emails'),
      expect.objectContaining({ method: 'POST', redirect: 'manual' }),
    );
  });

  it.each([
    'https://evil.test/',
    'https://api.resend.com.evil.test/',
    Object.assign(new URL('https://api.resend.com/'), { protocol: 'http:' }).href,
    'https://api.resend.com:8443/',
    'https://user@api.resend.com/',
  ])('rejects %s', async (url) => {
    await expect(request(url)).rejects.toThrow('not allowed');
  });

  it('cuts a request at the client timeout', async () => {
    const hanging = createHttpClient(
      ['api.resend.com'],
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new Error('timed out'));
          });
        }),
      5,
    );

    await expect(hanging('https://api.resend.com/')).rejects.toThrow('timed out');
  });

  it('also stops when the caller cancels', async () => {
    const watching = vi.fn<typeof fetch>(() => Promise.resolve(new Response('ok')));
    const controller = new AbortController();
    controller.abort();

    await createHttpClient(['api.resend.com'], watching)('https://api.resend.com/', {
      signal: controller.signal,
    });

    expect(watching.mock.lastCall?.[1]?.signal?.aborted).toBe(true);
  });
});
