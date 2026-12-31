import { describe, expect, it } from 'vitest';
import { withSecurityHeaders } from '../src/security.ts';

const secured = (options?: Parameters<typeof withSecurityHeaders>[2]) =>
  withSecurityHeaders(new Response('ok', { status: 201 }), 'abc', options);

const directives = (response: Response) =>
  (response.headers.get('content-security-policy') ?? '').split('; ');

describe('security headers', () => {
  it('keeps the response and adds a strict policy', () => {
    const response = secured();

    expect(response.status).toBe(201);
    expect(directives(response)).toEqual(
      expect.arrayContaining([
        "default-src 'none'",
        "script-src 'self' 'nonce-abc'",
        "form-action 'self'",
        "frame-ancestors 'none'",
        "base-uri 'none'",
      ]),
    );
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('referrer-policy')).toBe('same-origin');
    expect(response.headers.get('strict-transport-security')).toContain('max-age=');
  });

  it('adds only the sources the app asks for', () => {
    const response = secured({
      scripts: ['https://a.test'],
      frames: ['https://a.test'],
      forms: ['https://b.test'],
    });

    expect(directives(response)).toEqual(
      expect.arrayContaining([
        "script-src 'self' 'nonce-abc' https://a.test",
        'frame-src https://a.test',
        "form-action 'self' https://b.test",
      ]),
    );
  });

  it('allows images from another origin only when asked', () => {
    expect(directives(secured())).toContain("img-src 'self' data:");
    expect(directives(secured({ images: ['https://img.plovatto.dev'] }))).toContain(
      "img-src 'self' data: https://img.plovatto.dev",
    );
  });

  it('adds connect sources only when asked', () => {
    expect(directives(secured())).toContain("connect-src 'self'");
    expect(directives(secured({ connects: ['https://c.test'] }))).toContain(
      "connect-src 'self' https://c.test",
    );
  });

  it('lets a page be framed only by the origins it names and drops the frame deny', () => {
    const response = secured({ frameAncestors: ['https://loja.plovatto.dev'] });

    expect(directives(response)).toContain('frame-ancestors https://loja.plovatto.dev');
    expect(directives(response)).not.toContain("frame-ancestors 'none'");
    expect(response.headers.get('x-frame-options')).toBeNull();
    expect(secured().headers.get('x-frame-options')).toBe('DENY');
    expect(secured({ frameAncestors: [] }).headers.get('x-frame-options')).toBe('DENY');
  });

  it('allows the dev server inline scripts and socket only in development', () => {
    expect(directives(secured({ development: true }))).toEqual(
      expect.arrayContaining(["script-src 'self' 'unsafe-inline'", "connect-src 'self' ws:"]),
    );
  });
});

describe('style sources', () => {
  const hash = "'sha256-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='";
  const styleSource = (response: Response) =>
    directives(response).find((entry) => entry.startsWith('style-src'));

  it('adds the given hashes in production and keeps the default otherwise', () => {
    expect(styleSource(secured({ styles: [hash] }))).toBe(`style-src 'self' ${hash}`);
    expect(styleSource(secured())).toBe("style-src 'self'");
  });

  it('allows only inline styles in development, because a hash would turn them off', () => {
    expect(styleSource(secured({ development: true, styles: [hash] }))).toBe(
      "style-src 'self' 'unsafe-inline'",
    );
  });
});

describe('public page headers', () => {
  it('drops the inline script source and takes a referrer policy', () => {
    const response = secured({
      inlineScripts: false,
      referrerPolicy: 'strict-origin-when-cross-origin',
    });

    expect(directives(response)).toContain("script-src 'self'");
    expect(response.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
  });
});
