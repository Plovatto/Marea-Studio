import { describe, expect, it } from 'vitest';
import { isReservedSlug, siteNameSchema, slugSchema } from '../src/index.ts';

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
