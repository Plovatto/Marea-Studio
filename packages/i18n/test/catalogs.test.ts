import { describe, expect, it } from 'vitest';
import { ERROR_CODES, LOCALE_NAMES, translateError } from '../src';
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

it.each(ALL)('translates every error code in %s', (locale) => {
  const messages: Partial<Record<string, Record<string, string>>> = catalogs.errors.messages;

  expect(Object.keys(messages[locale] ?? {}).sort((a, b) => a.localeCompare(b))).toEqual(
    [...ERROR_CODES].sort((a, b) => a.localeCompare(b)),
  );
});

it('translates an error code in the asked locale', () => {
  expect(translateError('en', 'code.invalid')).toBe('Wrong code.');
});

it('no longer carries the stale coming-soon label or the missing message list note', () => {
  const apps: Partial<Record<string, Record<string, string>>> = catalogs.apps.messages;
  const contact: Partial<Record<string, Record<string, string>>> = catalogs.contact.messages;

  for (const locale of ALL) {
    expect(apps[locale]).not.toHaveProperty('soon');
    expect(contact[locale]?.notSent).toBeTruthy();
  }
  expect(contact.en?.notSent).not.toMatch(/not available/);
  expect(contact['pt-BR']?.notSent).not.toMatch(/não está disponível/);
});
