import {
  collectFields,
  LIMITS,
  siteSchema,
  sourceHashOf,
  type Entries,
  type Site,
  type TranslationConfig,
  type TranslationStatus,
} from '@marea/schema';
import { describe, expect, it } from 'vitest';
import example from '../../schema/examples/basic-site.json' with { type: 'json' };
import {
  disableApp,
  dropTranslation,
  enableApp,
  markStillValid,
  pruneTranslations,
  reviewAll,
  setMainLanguage,
  setTranslationConfig,
  setTranslationText,
} from '../src/index.ts';

const parsed = siteSchema.parse(example);
const base: Site = { ...parsed, i18n: { ...parsed.i18n, enabled: ['pt-BR'], overrides: {} } };
const [hero] = base.sections;
if (!hero) throw new Error('fixture');
const TITLE = 'meta.title';
const SOURCE = base.meta.title;
const CONFIG: TranslationConfig = { languages: ['fr', 'de'], switcher: 'top', doNotTranslate: [] };

const entry = (status: TranslationStatus, source = SOURCE, text = 'Titre') => ({
  text,
  sourceHash: sourceHashOf(source),
  status,
});

const enabled = (translations?: Record<string, Entries>): Site =>
  siteSchema.parse({
    ...base,
    apps: { translation: { enabled: true, config: CONFIG } },
    ...(translations && { translations }),
  });

const frenchOf = (site: Site) => site.translations?.fr;

describe('enableApp for translation', () => {
  it('turns it on with one extra language that is never the main one', () => {
    const on = enableApp(base, 'translation', hero);

    expect(on.apps.translation).toEqual({
      enabled: true,
      config: { languages: ['en'], switcher: 'top', doNotTranslate: [] },
    });
    expect(on.sections).toBe(base.sections);
    expect(siteSchema.safeParse(on).success).toBe(true);
    const english = {
      ...base,
      i18n: { ...base.i18n, main: 'en' as const, enabled: ['en' as const] },
    };
    expect(enableApp(english, 'translation', hero).apps.translation?.config.languages).toEqual([
      'es',
    ]);
  });

  it('is a no-op when already on and keeps the old setup when turned on again', () => {
    const on = enableApp(base, 'translation', hero);

    expect(enableApp(on, 'translation', hero)).toBe(on);
    const off = disableApp(enabled(), 'translation');
    expect(off.apps.translation?.enabled).toBe(false);
    expect(enableApp(off, 'translation', hero).apps.translation?.config).toEqual(CONFIG);
  });
});

describe('setTranslationConfig', () => {
  it('changes languages, switcher and glossary', () => {
    const site = enabled();
    const next = setTranslationConfig(site, {
      languages: ['fr', 'es', 'it'],
      switcher: 'footer',
      doNotTranslate: ['Marea'],
    });

    expect(next.apps.translation?.config).toEqual({
      languages: ['fr', 'es', 'it'],
      switcher: 'footer',
      doNotTranslate: ['Marea'],
    });
    expect(siteSchema.safeParse(next).success).toBe(true);
  });

  it.each([
    ['the main language', { ...CONFIG, languages: ['pt-BR'] }],
    ['no language', { ...CONFIG, languages: [] }],
    ['a repeated language', { ...CONFIG, languages: ['fr', 'fr'] }],
    ['six languages', { ...CONFIG, languages: ['fr', 'de', 'es', 'it', 'nl', 'pl'] }],
    ['a repeated term', { ...CONFIG, doNotTranslate: ['a', 'a'] }],
    ['a term over the limit', { ...CONFIG, doNotTranslate: ['a'.repeat(LIMITS.glossaryTerm + 1)] }],
    [
      'too many terms',
      {
        ...CONFIG,
        doNotTranslate: Array.from({ length: LIMITS.glossary + 1 }, (_v, i) => `t${String(i)}`),
      },
    ],
  ] satisfies [string, TranslationConfig][])('refuses %s', (_name, config) => {
    const site = enabled();

    expect(setTranslationConfig(site, config)).toBe(site);
  });

  it('accepts exactly five languages and 50 terms of 60 characters', () => {
    const terms = Array.from(
      { length: LIMITS.glossary },
      (_v, i) => `${String(i).padStart(2, '0')}${'x'.repeat(LIMITS.glossaryTerm - 2)}`,
    );
    const next = setTranslationConfig(enabled(), {
      languages: ['fr', 'de', 'es', 'it', 'nl'],
      switcher: 'top',
      doNotTranslate: terms,
    });

    expect(next.apps.translation?.config.languages).toHaveLength(5);
    expect(next.apps.translation?.config.doNotTranslate).toHaveLength(LIMITS.glossary);
  });

  it('does nothing when the app is off or the config is the same', () => {
    const site = enabled();

    expect(setTranslationConfig(site, CONFIG)).toBe(site);
    expect(setTranslationConfig(base, CONFIG)).toBe(base);
  });

  it('drops the translations of a removed language but keeps the others', () => {
    const site = enabled({
      fr: { [TITLE]: entry('translated') },
      de: { [TITLE]: entry('translated') },
    });
    const next = setTranslationConfig(site, { ...CONFIG, languages: ['fr'] });

    expect(Object.keys(next.translations ?? {})).toEqual(['fr']);
    expect(siteSchema.safeParse(next).success).toBe(true);
  });

  it('drops the translation of a text that became a glossary term', () => {
    const site = enabled({ fr: { [TITLE]: entry('translated') } });
    const next = setTranslationConfig(site, { ...CONFIG, doNotTranslate: [SOURCE] });

    expect(next.translations).toBeUndefined();
  });
});

describe('setMainLanguage', () => {
  it('drops the new main language from the targets and its translations', () => {
    const site = enabled({
      fr: { [TITLE]: entry('translated') },
      de: { [TITLE]: entry('translated') },
    });
    const next = setMainLanguage(site, 'fr');

    expect(next.i18n.main).toBe('fr');
    expect(next.apps.translation?.config.languages).toEqual(['de']);
    expect(Object.keys(next.translations ?? {})).toEqual(['de']);
    expect(siteSchema.safeParse(next).success).toBe(true);
  });

  it('removes the app and the translations when the only target becomes the main language', () => {
    const site = siteSchema.parse({
      ...enabled({ fr: { [TITLE]: entry('translated') } }),
      apps: { translation: { enabled: true, config: { ...CONFIG, languages: ['fr'] } } },
    });
    const next = setMainLanguage(site, 'fr');

    expect(next.apps.translation).toBeUndefined();
    expect(next.translations).toBeUndefined();
    expect(siteSchema.safeParse(next).success).toBe(true);
  });

  it('keeps targets that are not the new main language and does nothing for the same one', () => {
    const site = enabled();

    expect(setMainLanguage(site, 'pt-BR')).toBe(site);
    expect(setMainLanguage(site, 'en').apps.translation?.config.languages).toEqual(['fr', 'de']);
  });

  it('drops a text override of the language that becomes the main one', () => {
    expect(parsed.i18n.overrides.en).toBeDefined();
    const next = setMainLanguage(parsed, 'en');

    expect(next.i18n.overrides.en).toBeUndefined();
    expect(siteSchema.safeParse(next).success).toBe(true);
  });
});

describe('setTranslationText', () => {
  it('stores the text as manual against the current source hash', () => {
    const next = setTranslationText(enabled(), 'fr', TITLE, '  Mon titre  ');

    expect(frenchOf(next)?.[TITLE]).toEqual({
      text: 'Mon titre',
      sourceHash: sourceHashOf(SOURCE),
      status: 'manual',
    });
  });

  it('refuses an unknown field, a language outside the app and an empty text', () => {
    const site = enabled();

    expect(setTranslationText(site, 'fr', 'nope.field', 'x')).toBe(site);
    expect(setTranslationText(site, 'es', TITLE, 'x')).toBe(site);
    expect(setTranslationText(site, 'fr', TITLE, '   ')).toBe(site);
    expect(setTranslationText(base, 'fr', TITLE, 'x')).toBe(base);
  });

  it('limits a line to the line maximum and refuses a line break in it', () => {
    const site = enabled();

    expect(frenchOf(setTranslationText(site, 'fr', TITLE, 'a'.repeat(LIMITS.text)))).toBeDefined();
    expect(setTranslationText(site, 'fr', TITLE, 'a'.repeat(LIMITS.text + 1))).toBe(site);
    expect(setTranslationText(site, 'fr', TITLE, 'a\nb')).toBe(site);
  });

  it('allows a paragraph up to the translation maximum', () => {
    const subtitle = collectFields(base, []).find((field) => field.kind === 'paragraph');
    if (!subtitle) throw new Error('fixture');
    const site = enabled();

    expect(
      frenchOf(setTranslationText(site, 'fr', subtitle.id, 'a'.repeat(LIMITS.translationText))),
    ).toBeDefined();
    expect(
      setTranslationText(site, 'fr', subtitle.id, 'a'.repeat(LIMITS.translationText + 1)),
    ).toBe(site);
  });

  it('is a no-op when the same manual text is saved again', () => {
    const once = setTranslationText(enabled(), 'fr', TITLE, 'Mon titre');

    expect(setTranslationText(once, 'fr', TITLE, 'Mon titre')).toBe(once);
  });
});

describe('markStillValid and reviewAll', () => {
  const changed = (status: TranslationStatus) =>
    enabled({ fr: { [TITLE]: entry(status, 'Texto antigo', 'Ancien') } });

  it.each(['manual', 'reviewed', 'stale'] as const)(
    'marks a %s text of an older source reviewed without touching the text',
    (status) => {
      const next = markStillValid(changed(status), 'fr', TITLE);

      expect(frenchOf(next)?.[TITLE]).toEqual({
        text: 'Ancien',
        sourceHash: sourceHashOf(SOURCE),
        status: 'reviewed',
      });
    },
  );

  it('revives a stale entry whose source went back to the translated one', () => {
    const site = enabled({ fr: { [TITLE]: entry('stale') } });

    expect(frenchOf(markStillValid(site, 'fr', TITLE))?.[TITLE]?.status).toBe('reviewed');
  });

  it('does nothing for a text that is current, unknown or in another language', () => {
    const site = enabled({ fr: { [TITLE]: entry('translated') } });

    expect(markStillValid(site, 'fr', TITLE)).toBe(site);
    expect(markStillValid(site, 'fr', 'nope')).toBe(site);
    expect(markStillValid(site, 'de', TITLE)).toBe(site);
  });

  it('reviews every stale text of one language at once and leaves the other language alone', () => {
    const site = enabled({
      fr: {
        [TITLE]: entry('stale', 'Texto antigo', 'Ancien'),
        'meta.description': entry('manual', 'Outra descrição', 'Vieille description'),
      },
      de: { [TITLE]: entry('stale', 'Texto antigo', 'Alt') },
    });
    const next = reviewAll(site, 'fr');

    expect(Object.values(next.translations?.fr ?? {}).map((item) => item.status)).toEqual([
      'reviewed',
      'reviewed',
    ]);
    expect(next.translations?.de).toBe(site.translations?.de);
    expect(reviewAll(next, 'fr')).toBe(next);
  });
});

describe('machine texts of an older source', () => {
  const others = collectFields(base, [])
    .filter((field) => field.id !== TITLE)
    .slice(0, 10);
  const site = enabled({
    fr: {
      [TITLE]: entry('manual', 'Texto antigo', 'Ancien'),
      ...Object.fromEntries(
        others.map((field) => [field.id, entry('translated', 'older', `Vieux ${field.id}`)]),
      ),
    },
  });

  it('are never approved by "review all": only the human text is', () => {
    const next = reviewAll(site, 'fr');
    const entries = next.translations?.fr ?? {};

    expect(entries[TITLE]?.status).toBe('reviewed');
    for (const field of others) expect(entries[field.id]).toBe(site.translations?.fr?.[field.id]);
  });

  it('are not approved by "still valid" either, so they are sent again', () => {
    const [first] = others;
    if (!first) throw new Error('fixture');

    expect(markStillValid(site, 'fr', first.id)).toBe(site);
  });
});

describe('reviewAll and hidden sections', () => {
  it('leaves a stale human entry of a hidden section untouched', () => {
    const field = `s.${hero.id}.c.title`;
    const stale = entry('manual', 'Old source', 'Owner wording');
    const site = siteSchema.parse({
      ...enabled({ fr: { [field]: stale } }),
      sections: base.sections.map((section) =>
        section.id === hero.id ? { ...section, hidden: true } : section,
      ),
    });

    expect(reviewAll(site, 'fr')).toBe(site);
    expect(site.translations?.fr?.[field]).toEqual(stale);
  });
});

describe('dropTranslation', () => {
  it('removes one entry so it can be translated again, and the language when it empties', () => {
    const site = enabled({ fr: { [TITLE]: entry('stale') } });
    const next = dropTranslation(site, 'fr', TITLE);

    expect(next.translations).toBeUndefined();
    expect(dropTranslation(next, 'fr', TITLE)).toBe(next);
  });

  it('keeps the other entries', () => {
    const site = enabled({
      fr: { [TITLE]: entry('stale'), 'meta.description': entry('translated') },
    });

    expect(Object.keys(dropTranslation(site, 'fr', TITLE).translations?.fr ?? {})).toEqual([
      'meta.description',
    ]);
  });
});

describe('pruneTranslations', () => {
  it('drops entries whose field no longer exists and keeps the rest', () => {
    const site = enabled({
      fr: { [TITLE]: entry('translated'), 's.gone000001.c.title': entry('manual') },
    });
    const next = pruneTranslations(site);

    expect(Object.keys(next.translations?.fr ?? {})).toEqual([TITLE]);
  });

  it('keeps the entries of a hidden section for when it returns', () => {
    const field = `s.${hero.id}.c.title`;
    const manual = entry('manual', 'x', 'Owner wording');
    const site = siteSchema.parse({
      ...enabled({ fr: { [field]: manual } }),
      sections: base.sections.map((section) =>
        section.id === hero.id ? { ...section, hidden: true } : section,
      ),
    });

    expect(pruneTranslations(site)).toBe(site);
    expect(pruneTranslations(site).translations?.fr?.[field]).toEqual(manual);
  });

  it('returns the same site when nothing is stale', () => {
    const site = enabled({ fr: { [TITLE]: entry('translated') } });

    expect(pruneTranslations(site)).toBe(site);
    expect(pruneTranslations(base)).toBe(base);
  });
});
