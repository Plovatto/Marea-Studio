import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json';
import {
  LANGUAGES,
  languageCookie,
  languageOfCookie,
  languageOfSegment,
  languagePage,
  languagePath,
  languageSegment,
  publishedLanguageKey,
  publishedLanguageKeys,
  siteSchema,
  translatedSite,
  type Site,
} from '../src/index.ts';

describe('language routes', () => {
  it('gives every language its own lowercase segment', () => {
    const segments = LANGUAGES.map(languageSegment);

    expect(new Set(segments).size).toBe(LANGUAGES.length);
    expect(segments).toContain('pt-br');
    expect(segments).toContain('zh-hans');
    for (const language of LANGUAGES) {
      expect(languageOfSegment(languageSegment(language))).toBe(language);
      expect(languagePath(language)).toBe(`/${languageSegment(language)}/`);
    }
  });

  it.each(['', 'PT-BR', 'pt-BR', 'zz', 'constructor', '__proto__', 'es/'])(
    'does not read %j as a language',
    (segment) => {
      expect(languageOfSegment(segment)).toBeUndefined();
    },
  );

  it('writes a first-party cookie for a year that only the site reads', () => {
    expect(languageCookie('zh-Hans')).toBe(
      '__Host-lang=zh-Hans; Path=/; Max-Age=31536000; SameSite=Lax; Secure',
    );
  });

  it.each([
    ['__Host-lang=es', 'es'],
    ['a=b; __Host-lang=pt-BR; c=d', 'pt-BR'],
    ['  __Host-lang=zh-Hans ', 'zh-Hans'],
    ['__Host-lang=EN', undefined],
    ['__Host-lang=', undefined],
    ['__Host-lang=en;x', 'en'],
    ['lang=en', undefined],
    ['x__Host-lang=en', undefined],
    ['', undefined],
    [null, undefined],
  ])('reads the cookie header %j as %j', (header, language) => {
    expect(languageOfCookie(header)).toBe(language);
  });

  it('keeps the language objects of a site under its own prefix', () => {
    expect(publishedLanguageKey('abc', 'pt-BR')).toBe('sites/abc/published/pt-BR.json');
    expect(publishedLanguageKeys('abc', ['es', 'fr'])).toEqual([
      'sites/abc/published/es.json',
      'sites/abc/published/fr.json',
    ]);
  });
});

describe('language page', () => {
  const site = siteSchema.parse({
    ...example,
    apps: {
      translation: {
        enabled: true,
        config: { languages: ['en', 'es'], switcher: 'footer', doNotTranslate: [] },
      },
    },
    translations: {
      en: {
        'meta.title': { text: 'Mare Studio', sourceHash: 'a'.repeat(16), status: 'manual' },
      },
    },
  });

  it('is the translated site without translations, overrides or the app, and still valid', () => {
    const page: Site = languagePage(site, 'en');

    expect(page.i18n).toMatchObject({ main: 'en', enabled: ['en'], overrides: {} });
    expect(page.translations).toBeUndefined();
    expect(page.apps.translation).toBeUndefined();
    expect(siteSchema.safeParse(page).success).toBe(true);
    expect(page.sections).toEqual(translatedSite(site, 'en').sections);
  });

  it('does not touch the site it was built from', () => {
    languagePage(site, 'en');

    expect(site.translations?.en).toBeDefined();
    expect(site.apps.translation?.enabled).toBe(true);
    expect(site.i18n.main).toBe('pt-BR');
  });
});
