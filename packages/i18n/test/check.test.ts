import { describe, expect, it } from 'vitest';
import type { Catalog } from '../src/catalog';
import { checkCatalog } from '../src/check';

const valid: Catalog = {
  locales: ['pt-BR', 'en'],
  messages: {
    'pt-BR': { hello: 'Olá, {name}', bye: 'Tchau' },
    en: { hello: 'Hello, {name}', bye: 'Bye' },
  },
};

function withEnglish(en: Record<string, string>): Catalog {
  return { locales: valid.locales, messages: { ...valid.messages, en } };
}

describe('checkCatalog', () => {
  it('accepts a complete catalog', () => {
    expect(checkCatalog(valid)).toEqual([]);
  });

  it('accepts placeholders in a different order', () => {
    const catalog: Catalog = {
      locales: ['pt-BR', 'en'],
      messages: { 'pt-BR': { range: '{from} a {to}' }, en: { range: 'up to {to} from {from}' } },
    };
    expect(checkCatalog(catalog)).toEqual([]);
  });

  it.each([
    ['a missing key', { hello: 'Hello, {name}' }, 'en: missing key "bye"'],
    ['an extra key', { hello: 'Hello, {name}', bye: 'Bye', hi: 'Hi' }, 'en: extra key "hi"'],
    ['a blank message', { hello: 'Hello, {name}', bye: '  ' }, 'en: blank message "bye"'],
    [
      'a renamed placeholder',
      { hello: 'Hello, {nome}', bye: 'Bye' },
      'en: placeholders differ in "hello"',
    ],
    ['a dropped placeholder', { hello: 'Hello', bye: 'Bye' }, 'en: placeholders differ in "hello"'],
    [
      'an added placeholder',
      { hello: 'Hello, {name}', bye: 'Bye {name}' },
      'en: placeholders differ in "bye"',
    ],
  ])('reports %s', (_case, en, problem) => {
    expect(checkCatalog(withEnglish(en))).toEqual([problem]);
  });

  it('reports an enabled locale without messages', () => {
    const catalog: Catalog = { locales: ['pt-BR', 'fr'], messages: { 'pt-BR': { bye: 'Tchau' } } };
    expect(checkCatalog(catalog)).toEqual(['fr: missing key "bye"']);
  });

  it('reports messages for a locale that is not enabled', () => {
    const catalog: Catalog = { locales: ['pt-BR'], messages: valid.messages };
    expect(checkCatalog(catalog)).toEqual(['en: locale is not enabled']);
  });

  it('requires the default locale', () => {
    const catalog: Catalog = { locales: ['en'], messages: { en: { bye: 'Bye' } } };
    expect(checkCatalog(catalog)).toEqual(['pt-BR: default locale is not enabled']);
  });
});
