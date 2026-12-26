import { env } from 'cloudflare:workers';
import { hostRedirect } from '@marea/schema';
import { beforeEach, describe, expect, it } from 'vitest';
import worker from '../workers/app.ts';
import { get, ORIGIN as STUDIO, withApp } from './setup.ts';

withApp();

const { SITE_HOSTS: kv, BUCKET } = env as unknown as { SITE_HOSTS: KVNamespace; BUCKET: R2Bucket };

const SITE = '0189aaaa-0000-7000-8000-0000000000c1';
const OTHER = '0189aaaa-0000-7000-8000-0000000000c2';
const ORIGIN = 'https://frameloja.plovatto.dev';
const HTTP = 'http';
const TURNSTILE = 'https://challenges.cloudflare.com';

const frame = (siteId: string, origin: string | null, extra = '') => {
  const query = origin === null ? '' : `?origin=${encodeURIComponent(origin)}`;
  return get(`/verificar/${siteId}${query}${extra}`);
};

const directive = (response: Response, name: string) =>
  (response.headers.get('content-security-policy') ?? '')
    .split('; ')
    .find((entry) => entry.startsWith(`${name} `));

beforeEach(async () => {
  await kv.put('host:frameloja.plovatto.dev', SITE);
  await kv.put('host:framemovida.plovatto.dev', hostRedirect(SITE, 'frameloja'));
  await kv.put('host:frameoutra.plovatto.dev', OTHER);
  await BUCKET.put(`sites/${SITE}/published.json`, '{}');
  await BUCKET.delete(`sites/${OTHER}/published.json`);
});

describe('visitor check frame', () => {
  it('serves the frame to the site it was asked for, framed only by that origin', async () => {
    const response = await frame(SITE, ORIGIN, '&lang=pt-BR&theme=dark');
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(directive(response, 'frame-ancestors')).toBe(`frame-ancestors ${ORIGIN}`);
    expect(response.headers.get('x-frame-options')).toBeNull();
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(response.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
    expect(response.headers.get('x-marea-frame-ancestor')).toBeNull();
    expect(html).toContain('<html lang="pt-BR">');
    expect(html).toContain(`data-site-id="${SITE}"`);
    expect(html).toContain(`data-origin="${ORIGIN}"`);
    expect(html).toContain('data-site-key="test-site-key"');
    expect(html).toContain('data-theme="dark"');
    expect(html).toContain('data-language="pt-br"');
    expect(html).not.toContain('test-turnstile-secret');
  });

  it('allows Turnstile scripts and frames, nothing more than before', async () => {
    const response = await frame(SITE, ORIGIN);

    expect(directive(response, 'script-src')).toContain(TURNSTILE);
    expect(directive(response, 'frame-src')).toBe(`frame-src ${TURNSTILE}`);
    expect(directive(response, 'connect-src')).toBe("connect-src 'self'");
    expect(directive(response, 'style-src')).toBe("style-src 'self'");
  });

  it('loads its script and style from the studio and has no inline script', async () => {
    const html = await (await frame(SITE, ORIGIN)).text();
    const scripts = html.match(/<script[^>]*>/g) ?? [];

    expect(scripts).toHaveLength(1);
    expect(scripts[0]).toMatch(/src="\/[^"]+"/);
    expect(html).toContain('<link rel="stylesheet"');
  });

  it.each([
    ['English when the language is unknown', '&lang=xx', 'en', 'en'],
    ['zh-cn for Simplified Chinese', '&lang=zh-Hans', 'zh-Hans', 'zh-cn'],
    ['the plain code for Japanese', '&lang=ja', 'ja', 'ja'],
  ])('uses %s', async (_label, query, lang, captcha) => {
    const html = await (await frame(SITE, ORIGIN, query)).text();

    expect(html).toContain(`<html lang="${lang}">`);
    expect(html).toContain(`data-language="${captcha}"`);
  });

  it('falls back to the automatic theme for an unknown theme', async () => {
    expect(await (await frame(SITE, ORIGIN, '&theme=pink')).text()).toContain('data-theme="auto"');
  });

  it.each([
    ['no origin', SITE, null],
    ['an unrelated origin', SITE, 'https://evil.test'],
    ['the studio itself', SITE, 'https://studio.test'],
    ['an unknown site address', SITE, 'https://nobody.plovatto.dev'],
    ['the address of another site', SITE, 'https://frameoutra.plovatto.dev'],
    ['an address that moved', SITE, 'https://framemovida.plovatto.dev'],
    ['a page without TLS', SITE, `${HTTP}://frameloja.plovatto.dev`],
    ['an origin with a path', SITE, `${ORIGIN}/x`],
    ['an origin with a port', SITE, `${ORIGIN}:8443`],
    ['an origin with a trailing dot', SITE, `${ORIGIN}.`],
    ['an origin with user info', SITE, 'https://user@frameloja.plovatto.dev'],
    ['an origin in capitals', SITE, 'https://FRAMELOJA.plovatto.dev'],
    [
      'a site that was never published or was unpublished',
      OTHER,
      'https://frameoutra.plovatto.dev',
    ],
    ['an unknown site id', 'unknown-site', ORIGIN],
    ['an id that is not a site id', 'a%20b', ORIGIN],
  ])('answers 404 without detail for %s', async (_label, siteId, origin) => {
    const response = await frame(siteId, origin);

    expect(response.status).toBe(404);
    expect(await response.text()).toBe('');
    expect(response.headers.get('x-frame-options')).toBe('DENY');
    expect(directive(response, 'frame-ancestors')).toBe("frame-ancestors 'none'");
    expect(response.headers.get('cache-control')).toBe('no-store');
  });
});

describe('visitor check frame query', () => {
  const at = (query: string) => get(`/verificar/${SITE}?${query}`);
  const origin = `origin=${encodeURIComponent(ORIGIN)}`;

  it('serves a site again once it has a published page', async () => {
    await BUCKET.put(`sites/${OTHER}/published.json`, '{}');

    expect((await frame(OTHER, 'https://frameoutra.plovatto.dev')).status).toBe(200);
  });

  it.each([
    ['a repeated origin', `${origin}&${origin}`],
    ['another origin after the right one', `${origin}&origin=https%3A%2F%2Fevil.test`],
    ['an unknown parameter', `${origin}&x=1`],
    ['a repeated language', `${origin}&lang=en&lang=ja`],
  ])('answers 404 for %s', async (_label, query) => {
    expect((await at(query)).status).toBe(404);
  });
});

describe('studio security headers outside the frame', () => {
  const sneaky = { 'x-marea-frame-ancestor': 'https://evil.test', 'x-mb-check': '1' };
  const ask = (path: string) => worker.fetch(new Request(`${STUDIO}${path}`, { headers: sneaky }));

  it.each(['/', '/entrar', '/_health'])(
    'ignores internal headers sent by a client on %s',
    async (path) => {
      const response = await ask(path);

      expect(directive(response, 'frame-ancestors')).toBe("frame-ancestors 'none'");
      expect(response.headers.get('x-frame-options')).toBe('DENY');
      expect(response.headers.get('x-marea-frame-ancestor')).toBeNull();
    },
  );

  it.each(['/ENTRAR', '/entrar/', '/Entrar'])(
    'keeps Turnstile on the sign-in page as %s',
    async (path) => {
      const response = await get(path);

      expect(directive(response, 'script-src')).toContain(TURNSTILE);
      expect(directive(response, 'frame-src')).toBe(`frame-src ${TURNSTILE}`);
    },
  );

  it.each(['/', '/_health', '/missing'])(
    'keeps %s closed to Turnstile and to framing',
    async (path) => {
      const response = await get(path);

      expect(directive(response, 'script-src')).not.toContain(TURNSTILE);
      expect(directive(response, 'frame-src')).toBeUndefined();
      expect(response.headers.get('x-frame-options')).toBe('DENY');
      expect(directive(response, 'frame-ancestors')).toBe("frame-ancestors 'none'");
    },
  );

  it('keeps Turnstile on the sign-in page, still never framed', async () => {
    const response = await get('/entrar');

    expect(directive(response, 'script-src')).toContain(TURNSTILE);
    expect(directive(response, 'frame-src')).toBe(`frame-src ${TURNSTILE}`);
    expect(response.headers.get('x-frame-options')).toBe('DENY');
  });
});
