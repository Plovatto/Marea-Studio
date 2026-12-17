import { describe, expect, it } from 'vitest';
import {
  addressOf,
  hostKey,
  isReservedSlug,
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
    '',
  ])('rejects %j', (slug) => {
    expect(slugSchema.safeParse(slug).success).toBe(false);
  });
});

describe('reserved slug', () => {
  it('tells reserved names apart', () => {
    expect(isReservedSlug('www')).toBe(true);
    expect(isReservedSlug('loja')).toBe(false);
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
