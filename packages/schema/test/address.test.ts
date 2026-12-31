import { describe, expect, it } from 'vitest';
import {
  addressOf,
  hostKey,
  hostRedirect,
  isReservedSlug,
  readHost,
  siteNameSchema,
  slugOfHost,
  slugSchema,
} from '../src/index.ts';

describe('slug', () => {
  it.each(['abc', 'a1-b2', 'x'.repeat(32), '123'])('accepts %s', (slug) => {
    expect(slugSchema.parse(slug)).toBe(slug);
  });

  it.each([
    'ab',
    'x'.repeat(33),
    '-ab',
    'ab-',
    'a--b',
    'Abc',
    'a b',
    'ação',
    'a.b',
    'www',
    'painel-marea',
    'smoke-test',
    'marea-studio',
    'img',
    'marea',
    'mareacrm',
    'marea-login',
    'login',
    'entrar',
    'conta',
    'suporte',
    'seguranca',
    'pagamento',
    'billing',
    'security',
    'account',
    'support',
    'mta-sts',
    'autoconfig',
    'autodiscover',
    '',
  ])('rejects %j', (slug) => {
    expect(slugSchema.safeParse(slug).success).toBe(false);
  });
});

describe('reserved slug', () => {
  it('tells reserved names apart', () => {
    expect(isReservedSlug('www')).toBe(true);
    expect(isReservedSlug('loja')).toBe(false);
    expect(isReservedSlug('amarea')).toBe(false);
    expect(isReservedSlug('mare')).toBe(false);
  });
});

describe('hosts of sites stored before a name was reserved', () => {
  it.each(['login', 'marea-x', 'suporte'])(
    'still reads %s as a host and a redirect target',
    (slug) => {
      expect(slugOfHost(`${slug}.plovatto.dev`, false)).toBe(slug);
      expect(readHost(hostRedirect('site-1', slug))).toEqual({
        siteId: 'site-1',
        redirectTo: slug,
      });
      expect(slugSchema.safeParse(slug).success).toBe(false);
    },
  );

  it.each(['www', 'app', 'studio', 'marea', 'marea-studio'])(
    'still refuses %s as a host',
    (slug) => {
      expect(slugOfHost(`${slug}.plovatto.dev`, false)).toBeUndefined();
    },
  );

  it('refuses a redirect to a malformed slug', () => {
    expect(readHost('redirect:site-1:-bad-')).toBeUndefined();
  });

  it('keeps the image host out of the site addresses', () => {
    expect(isReservedSlug('img')).toBe(true);
    expect(slugOfHost('img.plovatto.dev', false)).toBeUndefined();
  });
});

describe('site name', () => {
  it('trims and counts an emoji as one character', () => {
    expect(siteNameSchema.parse('  Café 🌊  ')).toBe('Café 🌊');
    expect(siteNameSchema.safeParse('🌊'.repeat(60)).success).toBe(true);
  });

  it.each(['', '   ', 'x'.repeat(61), `a${String.fromCodePoint(10)}b`])('rejects %j', (name) => {
    expect(siteNameSchema.safeParse(name).success).toBe(false);
  });
});

describe('site address', () => {
  it('builds the address and the host key', () => {
    expect(addressOf('loja')).toBe('loja.plovatto.dev');
    expect(hostKey(addressOf('loja'))).toBe('host:loja.plovatto.dev');
  });

  it.each(['loja.plovatto.dev', 'loja.plovatto.dev.'])('reads the slug of %s', (hostname) => {
    expect(slugOfHost(hostname, false)).toBe('loja');
  });

  it.each([
    'plovatto.dev',
    'app.plovatto.dev',
    'marea-studio.plovatto.dev',
    'www.plovatto.dev',
    'a.loja.plovatto.dev',
    'ab.plovatto.dev',
    'loja.example.com',
    'lojaplovatto.dev',
    'loja.localhost',
  ])('finds no slug in %s', (hostname) => {
    expect(slugOfHost(hostname, false)).toBeUndefined();
  });

  it('serves the reserved smoke test site', () => {
    expect(slugOfHost('smoke-test.plovatto.dev', false)).toBe('smoke-test');
  });

  it('reads a localhost address only when allowed', () => {
    expect(slugOfHost('loja.localhost', true)).toBe('loja');
    expect(slugOfHost('localhost', true)).toBeUndefined();
  });
});

describe('host value', () => {
  it('reads a site id and a redirect to a new address of the same site', () => {
    expect(readHost('0190b6a8-0000-7000-8000-000000000000')).toEqual({
      siteId: '0190b6a8-0000-7000-8000-000000000000',
    });
    expect(readHost('smoke-test')).toEqual({ siteId: 'smoke-test' });
    expect(readHost(hostRedirect('id-1', 'nova'))).toEqual({ siteId: 'id-1', redirectTo: 'nova' });
  });

  it.each([
    'redirect:',
    'redirect:nova',
    'redirect::nova',
    'redirect:id-1:',
    'redirect:id-1:admin',
    'redirect:id-1:Nova',
    'redirect:id-1:evil.example.com',
    'redirect:id-1:a/b',
  ])('refuses the redirect %j', (value) => {
    expect(readHost(value)).toBeUndefined();
  });
});
