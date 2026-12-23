import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json';
import {
  collectFields,
  languagePage,
  siteSchema,
  sourceHashOf,
  type Language,
  type Site,
} from '../src/index.ts';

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

const LIMIT_MS = 150;

describe('language pages of a large site', () => {
  it('builds five languages from one field list within a stable CPU bound', () => {
    const run = () => {
      const started = performance.now();
      const pages = TARGETS.map((language) => JSON.stringify(languagePage(site, language, fields)));
      return { elapsed: performance.now() - started, size: pages.join('').length };
    };
    run();
    const best = Math.min(...Array.from({ length: 5 }, run).map((result) => result.elapsed));

    expect(JSON.stringify(site.sections).length).toBeGreaterThan(200 * 1024);
    expect(best).toBeLessThan(LIMIT_MS);
  });

  it('puts every translated text in its page and leaves the site untouched', () => {
    const before = JSON.stringify(site);

    const page = languagePage(site, 'es', fields);

    expect(JSON.stringify(page)).toContain(`${site.meta.title} es`);
    expect(JSON.stringify(site)).toBe(before);
  });
});
