import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import {
  publishedSite,
  siteSchema,
  withoutHiddenSections,
  type Site,
  type Translations,
} from '../src/index.ts';

const base = siteSchema.parse({
  ...example,
  sections: example.sections.filter(
    (section) =>
      section.type !== 'contact' && section.type !== 'newsletter' && section.type !== 'booking',
  ),
});

const PRICING = 'pricing0001';
const FAQ = 'faq0000001';
const CTA = 'cta0000001';
const SECRET = 'Secret next month prices';

const PLANS: Site['apps'] = {
  plans: {
    enabled: true,
    config: {
      sectionId: PRICING,
      billing: { cycle: 'mensal', annualDiscount: 0 },
      trial: { on: false },
      rules: { reminder: true, selfCancel: true, planChange: true },
    },
  },
};

const MAP: Site['apps'] = {
  location: {
    enabled: true,
    config: { sectionId: 'mapsection1', address: 'Rua Secreta 1', hours: '', phone: '' },
  },
};

const hide = (site: Site, ...ids: string[]): Site => ({
  ...site,
  sections: site.sections.map((section) =>
    ids.includes(section.id) ? { ...section, hidden: true } : section,
  ),
});

const withSecret = (site: Site): Site =>
  siteSchema.parse({
    ...site,
    sections: site.sections.map((section) =>
      section.id === FAQ ? { ...section, content: { ...section.content, title: SECRET } } : section,
    ),
  });

const ids = (site: Site) => site.sections.map((section) => section.id);

const entry = (text: string) => ({
  text,
  sourceHash: '0123456789abcdef',
  status: 'translated' as const,
});

const withTranslations = (site: Site, translations: Translations): Site =>
  siteSchema.parse({
    ...site,
    apps: {
      ...site.apps,
      translation: {
        enabled: true,
        config: { languages: ['en', 'es'], switcher: 'top', doNotTranslate: [] },
      },
    },
    translations,
  });

describe('hidden sections on the public page', () => {
  it('drops a hidden section and every word of it', () => {
    const draft = hide(withSecret(base), FAQ);

    const page = withoutHiddenSections(draft);

    expect(ids(page)).not.toContain(FAQ);
    expect(JSON.stringify(page)).not.toContain(SECRET);
    expect(ids(draft)).toContain(FAQ);
  });

  it('keeps every other section, in order', () => {
    expect(ids(withoutHiddenSections(hide(base, FAQ)))).toEqual(
      ids(base).filter((id) => id !== FAQ),
    );
  });

  it('returns the same site when no section is hidden', () => {
    const draft = withSecret(base);

    expect(withoutHiddenSections(draft)).toBe(draft);
  });

  it('leaves the published copy as it was, with the hidden section in it', () => {
    const draft = hide(withSecret(base), FAQ);

    expect(ids(publishedSite(draft))).toContain(FAQ);
  });

  it('keeps the links and buttons that targeted it, which the page does not show', () => {
    const page = withoutHiddenSections(hide(base, FAQ));

    expect(page.nav.links.map((link) => link.targetSectionId)).toContain(FAQ);
    expect(page.nav.button.targetSectionId).toBe(PRICING);
  });

  it('drops the plans app that sells a hidden pricing section', () => {
    const draft = hide(siteSchema.parse({ ...base, apps: PLANS }), PRICING);

    const page = withoutHiddenSections(draft);

    expect(ids(page)).not.toContain(PRICING);
    expect(page.apps.plans).toBeUndefined();
    expect(JSON.stringify(page)).not.toContain('plan000001');
  });

  it('drops the settings of any app hosted by a hidden section', () => {
    const draft = hide(siteSchema.parse({ ...base, apps: MAP }), 'mapsection1');

    const page = withoutHiddenSections(draft);

    expect(page.apps.location).toBeUndefined();
    expect(JSON.stringify(page)).not.toContain('Rua Secreta');
  });

  it('keeps the plans app while its section is shown or another section is hidden', () => {
    const draft = siteSchema.parse({ ...base, apps: PLANS });

    expect(withoutHiddenSections(draft).apps.plans?.enabled).toBe(true);
    expect(withoutHiddenSections(hide(draft, FAQ)).apps.plans?.enabled).toBe(true);
  });

  it('drops the translations of a hidden section and keeps the rest', () => {
    const draft = hide(
      withTranslations(base, {
        en: {
          [`s.${FAQ}.c.title`]: entry('Secret'),
          [`s.${CTA}.c.title`]: entry('Shown'),
        },
        es: { [`s.${FAQ}.c.title`]: entry('Secreto') },
      }),
      FAQ,
    );

    const page = withoutHiddenSections(draft);

    expect(page.translations).toEqual({ en: { [`s.${CTA}.c.title`]: entry('Shown') } });
    expect(JSON.stringify(page)).not.toContain('Secreto');
  });

  it('drops the translations altogether when every entry belonged to a hidden section', () => {
    const draft = hide(
      withTranslations(base, { en: { [`s.${FAQ}.c.title`]: entry('Secret') } }),
      FAQ,
    );

    expect(withoutHiddenSections(draft).translations).toBeUndefined();
  });

  it('does not match a section whose id only starts with the hidden id', () => {
    const longer = `${FAQ}x`;
    const draft = hide(
      withTranslations(base, {
        en: {
          [`s.${FAQ}.c.title`]: entry('Hidden'),
          [`s.${longer}.c.title`]: entry('Other'),
        },
      }),
      FAQ,
    );

    expect(withoutHiddenSections(draft).translations).toEqual({
      en: { [`s.${longer}.c.title`]: entry('Other') },
    });
  });

  it('empties the page when every section is hidden', () => {
    expect(withoutHiddenSections(hide(base, ...ids(base))).sections).toEqual([]);
  });

  it('gives the same page when it runs twice', () => {
    const once = withoutHiddenSections(hide(withSecret(base), FAQ, CTA));

    expect(withoutHiddenSections(once)).toEqual(once);
  });

  it('does not change the draft it was given', () => {
    const draft = hide(withSecret(base), FAQ);
    const before = JSON.stringify(draft);

    withoutHiddenSections(draft);

    expect(JSON.stringify(draft)).toBe(before);
  });
});
