import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import { LIMITS, siteRulesHold, siteSchema } from '../src/index.ts';

const base = siteSchema.parse(example);

const config = (overrides: Record<string, unknown> = {}) => ({
  languages: ['en', 'es'],
  switcher: 'top',
  doNotTranslate: ['Marea'],
  ...overrides,
});

const entry = (overrides: Record<string, unknown> = {}) => ({
  text: 'Hello',
  sourceHash: '0123456789abcdef',
  status: 'translated',
  ...overrides,
});

const build = (appConfig: unknown, translations?: unknown, main = 'pt-BR') => ({
  ...base,
  i18n: { ...base.i18n, main, enabled: [main], overrides: {} },
  apps: { ...base.apps, translation: { enabled: true, config: appConfig } },
  ...(translations === undefined ? {} : { translations }),
});

const parses = (value: unknown) => siteSchema.safeParse(value).success;

describe('translation app config', () => {
  it('accepts a valid config and a site without translations', () => {
    expect(parses(build(config()))).toBe(true);
    expect(parses(base)).toBe(true);
  });

  it('accepts up to 5 languages and rejects more or none', () => {
    const five = ['en', 'es', 'fr', 'de', 'it'];
    expect(parses(build(config({ languages: five })))).toBe(true);
    expect(parses(build(config({ languages: [...five, 'nl'] })))).toBe(false);
    expect(parses(build(config({ languages: [] })))).toBe(false);
  });

  it('rejects repeated, unknown and main languages', () => {
    expect(parses(build(config({ languages: ['en', 'en'] })))).toBe(false);
    expect(parses(build(config({ languages: ['xx'] })))).toBe(false);
    expect(parses(build(config({ languages: ['pt-BR'] })))).toBe(false);
    expect(parses(build(config({ languages: ['en'] }), undefined, 'en'))).toBe(false);
  });

  it('allows only the top and footer switcher positions', () => {
    expect(parses(build(config({ switcher: 'footer' })))).toBe(true);
    expect(parses(build(config({ switcher: 'oculto' })))).toBe(false);
  });

  it('bounds the do-not-translate list and its terms', () => {
    const terms = Array.from({ length: LIMITS.glossary }, (_, index) => `term ${String(index)}`);
    expect(parses(build(config({ doNotTranslate: terms })))).toBe(true);
    expect(parses(build(config({ doNotTranslate: [...terms, 'extra'] })))).toBe(false);
    expect(parses(build(config({ doNotTranslate: ['a', 'a'] })))).toBe(false);
    expect(parses(build(config({ doNotTranslate: [''] })))).toBe(false);
    expect(parses(build(config({ doNotTranslate: ['x'.repeat(LIMITS.glossaryTerm + 1)] })))).toBe(
      false,
    );
  });

  it('rejects unknown keys', () => {
    expect(parses(build(config({ extra: true })))).toBe(false);
  });
});

describe('translations store', () => {
  it('accepts entries of the configured languages with every status', () => {
    const fields = {
      'meta.title': entry(),
      'section.abc.title': entry({ status: 'manual' }),
      'section.abc.text': entry({ status: 'stale' }),
      'section.abc.cta': entry({ status: 'reviewed' }),
    };
    expect(parses(build(config(), { en: fields }))).toBe(true);
    expect(siteRulesHold(siteSchema.parse(build(config(), { en: fields })))).toBe(true);
  });

  it('rejects a language outside the app config or without the app', () => {
    expect(parses(build(config(), { fr: { 'meta.title': entry() } }))).toBe(false);
    expect(parses({ ...base, translations: { en: { 'meta.title': entry() } } })).toBe(false);
    expect(parses({ ...base, translations: {} })).toBe(true);
  });

  it('rejects the main language as a translation target', () => {
    expect(parses(build(config(), { 'pt-BR': { 'meta.title': entry() } }))).toBe(false);
  });

  it('rejects a bad status, hash, field id, text or unknown key', () => {
    const wrap = (value: Record<string, unknown>) =>
      build(config(), { en: { 'meta.title': value } });
    expect(parses(wrap(entry({ status: 'done' })))).toBe(false);
    expect(parses(wrap(entry({ sourceHash: 'ABC' })))).toBe(false);
    expect(parses(wrap(entry({ sourceHash: '0123456789abcde' })))).toBe(false);
    expect(parses(wrap(entry({ text: '' })))).toBe(false);
    expect(parses(wrap(entry({ text: 'x'.repeat(LIMITS.translationText + 1) })))).toBe(false);
    expect(parses(wrap(entry({ manual: true })))).toBe(false);
    expect(parses(build(config(), { en: { 'bad id!': entry() } }))).toBe(false);
    expect(parses(build(config(), { en: { ['x'.repeat(121)]: entry() } }))).toBe(false);
  });

  it('bounds the number of fields per language', () => {
    const many = Object.fromEntries(
      Array.from({ length: LIMITS.translationFields + 1 }, (_, index) => [
        `f${String(index)}`,
        entry(),
      ]),
    );
    expect(parses(build(config(), { en: many }))).toBe(false);
    const allowed = Object.fromEntries(
      Array.from({ length: LIMITS.translationFields }, (_, index) => [
        `f${String(index)}`,
        entry(),
      ]),
    );
    expect(parses(build(config(), { en: allowed }))).toBe(true);
  });

  it('keeps the translations of a disabled app', () => {
    const site = build(config(), { en: { 'meta.title': entry() } });
    site.apps.translation.enabled = false;
    expect(parses(site)).toBe(true);
  });
});
