import { describe, expect, it, vi } from 'vitest';
import type * as Fields from '../src/translation-fields.ts';
import example from '../examples/basic-site.json';
import {
  collectFields,
  languagePage,
  siteSchema,
  sourceHashOf,
  type Language,
  type Site,
} from '../src/index.ts';

const collected = vi.hoisted(() => ({ calls: 0 }));

vi.mock('../src/translation-fields.ts', async (original) => {
  const actual = await original<typeof Fields>();
  return {
    ...actual,
    collectFields: (...args: Parameters<typeof actual.collectFields>) => {
      collected.calls += 1;
      return actual.collectFields(...args);
    },
  };
});

const TARGETS: Language[] = ['en', 'es', 'fr', 'de', 'it'];

const faq = example.sections.find((section) => section.type === 'faq');

const items = Array.from({ length: 20 }, (_, index) => ({
  id: `question${String(index).padStart(4, '0')}`,
  question: 'q'.repeat(160),
  answer: 'a'.repeat(1000),
}));

const base = siteSchema.parse({
  ...example,
  apps: {
    translation: {
      enabled: true,
      config: { languages: TARGETS, switcher: 'top', doNotTranslate: [] },
    },
  },
  sections: [
    ...example.sections,
    ...Array.from({ length: 9 }, (_, index) => ({
      ...faq,
      id: `largefaq${String(index).padStart(4, '0')}`,
      items,
    })),
  ],
});

const fields = collectFields(base, []);

const site: Site = {
  ...base,
  translations: Object.fromEntries(
    TARGETS.map((language) => [
      language,
      Object.fromEntries(
        fields.map((field) => [
          field.id,
          {
            text: `${field.text} ${language}`,
            sourceHash: sourceHashOf(field.text),
            status: 'translated',
          },
        ]),
      ),
    ]),
  ),
};

describe('language pages of a large site', () => {
  it('builds five languages from one field list without collecting the fields again', () => {
    collected.calls = 0;
    const pages = TARGETS.map((language) => languagePage(site, language, fields));

    expect(JSON.stringify(site.sections).length).toBeGreaterThan(200 * 1024);
    expect(collected.calls).toBe(0);
    expect(pages.map((page) => page.i18n.main)).toEqual(TARGETS);
  });

  it('collects the fields again for every language when no list is given', () => {
    collected.calls = 0;
    for (const language of TARGETS) languagePage(site, language);

    expect(collected.calls).toBe(TARGETS.length);
  });

  it('puts every translated text in its page and leaves the site untouched', () => {
    const before = JSON.stringify(site);

    const page = languagePage(site, 'es', fields);

    expect(JSON.stringify(page)).toContain(`${site.meta.title} es`);
    expect(JSON.stringify(site)).toBe(before);
  });
});
