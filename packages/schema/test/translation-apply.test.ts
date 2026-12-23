import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import {
  collectFields,
  siteSchema,
  sourceHashOf,
  translatedSite,
  type Entries,
  type Site,
  type TranslationStatus,
} from '../src/index.ts';

const base = siteSchema.parse(example);

const entry = (source: string, text: string, status: TranslationStatus = 'translated') => ({
  text,
  sourceHash: sourceHashOf(source),
  status,
});

const withEntries = (entries: Entries): Site =>
  siteSchema.parse({
    ...base,
    i18n: { ...base.i18n, enabled: ['pt-BR'], overrides: {} },
    apps: {
      translation: {
        enabled: true,
        config: { languages: ['fr'], switcher: 'top', doNotTranslate: [] },
      },
    },
    translations: { fr: entries },
  });

const fields = collectFields(base, []);
const sourceOf = (id: string) => fields.find((field) => field.id === id)?.text ?? '';

describe('translatedSite', () => {
  it('replaces page, navigation, block and item texts by field id', () => {
    const faq = base.sections.find((section) => section.type === 'faq');
    const question = faq?.items[0];
    const questionId = `s.faq0000001.i.${question?.id ?? ''}.question`;
    const ids = [
      'meta.title',
      'nav.button.text',
      'nav.links.0.text',
      's.hero000001.c.eyebrow',
      questionId,
    ];
    const site = withEntries(
      Object.fromEntries(ids.map((id) => [id, entry(sourceOf(id), `fr ${id}`)])),
    );

    const french = translatedSite(site, 'fr');

    expect(french.meta.title).toBe('fr meta.title');
    expect(french.nav.button.text).toBe('fr nav.button.text');
    expect(french.nav.links[0]?.text).toBe('fr nav.links.0.text');
    const hero = french.sections.find((section) => section.type === 'hero');
    expect(hero?.content.eyebrow).toBe('fr s.hero000001.c.eyebrow');
    const frenchFaq = french.sections.find((section) => section.type === 'faq');
    expect(frenchFaq?.items[0]?.question).toBe(`fr ${questionId}`);
    expect(frenchFaq?.items[1]).toBe(faq?.items[1]);
    expect(site.meta.title).toBe(base.meta.title);
  });

  it('uses the language for the fixed labels and keeps the original texts of the rest', () => {
    const french = translatedSite(withEntries({}), 'fr');

    expect(french.i18n.main).toBe('fr');
    expect(french.i18n.enabled).toEqual(['fr']);
    expect(french.meta.title).toBe(base.meta.title);
  });

  it.each([
    ['manual', true],
    ['reviewed', true],
    ['stale', false],
  ] as const)('applies a %s text only when it counts: %s', (status, applied) => {
    const text = sourceOf('meta.title');
    const french = translatedSite(
      withEntries({ 'meta.title': entry(text, 'Titre', status) }),
      'fr',
    );

    expect(french.meta.title).toBe(applied ? 'Titre' : text);
  });

  it('skips a text whose source changed since it was translated', () => {
    const old = entry('Um título antigo', 'Ancien titre');
    const french = translatedSite(withEntries({ 'meta.title': old }), 'fr');

    expect(french.meta.title).toBe(base.meta.title);
  });

  it('returns the original texts for a language without translations', () => {
    const french = translatedSite(base, 'fr');

    expect(collectFields(french, []).map((field) => field.text)).toEqual(
      fields.map((field) => field.text),
    );
  });
});
