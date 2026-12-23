import { afterEach, describe, expect, it, vi } from 'vitest';
import { answerVisitor, type VisitorDeps } from './public-visitor.server.ts';

const SITE_ID = '0189aaaa-0000-7000-8000-0000000000c1';
const ORIGIN = 'https://shop.plovatto.dev';

const deps = (): VisitorDeps => ({
  env: {
    DB: undefined as unknown as D1Database,
    SITE_HOSTS: {
      get: (key: string) => Promise.resolve(key === 'host:shop.plovatto.dev' ? SITE_ID : null),
    } as unknown as Pick<KVNamespace, 'get'>,
    TURNSTILE_SECRET_KEY: 'secret',
    BETTER_AUTH_URL: 'https://studio.test',
  },
  now: () => 0,
  allowLocalhost: false,
});

const request = (origin: string | null, method = 'POST') =>
  new Request('https://studio.test/api/planos/assinar', {
    method,
    headers: origin ? { origin } : {},
  });

afterEach(() => {
  vi.restoreAllMocks();
});

describe('answering a visitor of a published site', () => {
  it('turns an exception of the handler into a 500 with the stable code and the CORS grant', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const response = await answerVisitor(request(ORIGIN), deps(), () =>
      Promise.reject(new TypeError('d1 said ana@example.test')),
    );

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'error.unexpected' });
    expect(response.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(response.headers.get('vary')).toBe('origin');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(log.mock.calls)).not.toContain('ana@example.test');
    expect(log.mock.calls[0]).toEqual(['visitor handler failed', 'TypeError', SITE_ID]);
  });

  it('keeps the answer of the handler when it does not throw', async () => {
    const response = await answerVisitor(request(ORIGIN), deps(), () =>
      Promise.resolve(Response.json({ ok: true }, { status: 201 })),
    );

    expect(response.status).toBe(201);
    expect(response.headers.get('access-control-allow-origin')).toBe(ORIGIN);
  });

  it('still refuses an unknown origin without any CORS grant and never calls the handler', async () => {
    const handle = vi.fn(() => Promise.resolve(new Response('no')));
    const response = await answerVisitor(request('https://evil.test'), deps(), handle);

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'request.forbidden' });
    expect(response.headers.get('access-control-allow-origin')).toBeNull();
    expect(handle).not.toHaveBeenCalled();
  });
});
