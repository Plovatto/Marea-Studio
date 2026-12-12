import { describe, expect, it } from 'vitest';
import * as catalogs from '../src/catalogs';
import { checkCatalog } from '../src/check';

describe.each(Object.entries(catalogs))('catalog %s', (_name, catalog) => {
  it('is complete in every enabled locale', () => {
    expect(checkCatalog(catalog)).toEqual([]);
  });
});

it('ships the published site texts in all six locales', () => {
  expect(catalogs.blocks.locales).toEqual(['pt-BR', 'en', 'es', 'fr', 'de', 'it']);
});
