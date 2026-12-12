import { describe, expect, it } from 'vitest';
import { defineCatalog } from '../src/catalog';
import { createTranslator } from '../src/translator';

const t = createTranslator(
  defineCatalog({
    locales: ['pt-BR', 'en'],
    messages: {
      'pt-BR': { bye: 'Tchau', range: '{from} a {to}, desde {from}' },
      en: { bye: 'Bye', range: '{from} to {to}, since {from}' },
    },
  }),
);

describe('createTranslator', () => {
  it('returns the message of the requested locale', () => {
    expect(t('en', 'bye')).toBe('Bye');
  });

  it('fills every occurrence of each placeholder', () => {
    expect(t('en', 'range', { from: 1, to: 'ten' })).toBe('1 to ten, since 1');
  });

  it('inserts values literally', () => {
    expect(t('en', 'range', { from: '$&', to: '{from}' })).toBe('$& to {from}, since $&');
  });

  it('falls back to pt-BR for a locale the catalog does not enable', () => {
    expect(t('de', 'bye')).toBe('Tchau');
  });

  it('never shows the raw key', () => {
    expect(t('en', 'unknown' as 'bye')).toBe('');
  });
});
