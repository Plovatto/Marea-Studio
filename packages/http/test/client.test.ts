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
});
