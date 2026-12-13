import { describe, expect, it } from 'vitest';
import { LOCALE_NAMES } from '../src';
import * as catalogs from '../src/catalogs';
import { checkCatalog } from '../src/check';

describe.each(Object.entries(catalogs))('catalog %s', (_name, catalog) => {
  it('is complete in every enabled locale', () => {
    expect(checkCatalog(catalog)).toEqual([]);
  });
});

const ALL = ['pt-BR', 'en', 'es', 'fr', 'de', 'it', 'nl', 'pl', 'tr', 'ja', 'ko', 'zh-Hans'];

it.each(Object.entries(catalogs))('ships %s in all twelve locales', (_name, catalog) => {
  expect(catalog.locales).toEqual(ALL);
});

it('names every locale in its own language', () => {
  expect(Object.keys(LOCALE_NAMES)).toEqual(ALL);
});
