import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import {
  publishedSite,
  siteSchema,
  withoutDeadAppSections,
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

const FREE_BUTTON = {
  id: 'freebutton1',
  kind: 'botao',
  x: 10,
  y: 10,
  w: 200,
  rot: 0,
  z: 1,
  opacity: 100,
  text: 'Go',
  size: 'm',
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

describe('hidden sections at publish', () => {
  it('drops a hidden section and every word of it from the published page', () => {
    const draft = hide(withSecret(base), FAQ);

    const published = publishedSite(draft);

    expect(ids(published)).not.toContain(FAQ);
    expect(JSON.stringify(published)).not.toContain(SECRET);
    expect(JSON.stringify(published)).not.toContain(FAQ);
    expect(ids(draft)).toContain(FAQ);
  });

  it('keeps every other section, in order', () => {
    const published = publishedSite(hide(base, FAQ));

    expect(ids(published)).toEqual(ids(base).filter((id) => id !== FAQ));
  });

  it('changes nothing when no section is hidden', () => {
    expect(ids(publishedSite(withSecret(base)))).toEqual(ids(withoutDeadAppSections(base)));
    expect(JSON.stringify(publishedSite(withSecret(base)))).toContain(SECRET);
  });

  it('removes the buttons and links that pointed at the hidden section', () => {
    const draft = hide(
      siteSchema.parse({
        ...base,
        nav: {
          ...base.nav,
          button: { text: 'Plans', targetSectionId: FAQ },
          links: [
            { text: 'Questions', targetSectionId: FAQ },
            { text: 'Top', targetSectionId: 'hero000001' },
          ],
        },
        sections: base.sections.map((section) => {
          if (section.id === 'hero000001') {
            return {
              ...section,
              free: [FREE_BUTTON, { ...FREE_BUTTON, id: 'freebutton2', targetSectionId: FAQ }],
            };
          }
          return section.type === 'pricing'
            ? {
                ...section,
                items: section.items.map((plan, index) =>
                  index === 0 ? { ...plan, button: { text: 'Ask', targetSectionId: FAQ } } : plan,
                ),
              }
            : section;
        }),
      }),
      FAQ,
    );

    const published = publishedSite(draft);

    expect(published.nav.links.map((link) => link.text)).toEqual(['Top']);
    expect('targetSectionId' in published.nav.button).toBe(false);
    expect(published.sections[0]?.free.map((element) => element.id)).toEqual(['freebutton1']);
    expect(JSON.stringify(published)).not.toContain(FAQ);
    expect(siteSchema.safeParse(published).success).toBe(true);
  });

  it('keeps the buttons that point at a section that stays', () => {
    const published = publishedSite(hide(base, FAQ));

    expect(published.nav.button.targetSectionId).toBe(PRICING);
  });

  it('drops a hidden pricing section with the plans app that sells it', () => {
    const draft = hide(siteSchema.parse({ ...base, apps: PLANS }), PRICING);

    const published = publishedSite(draft);

    expect(ids(published)).not.toContain(PRICING);
    expect(published.apps.plans).toBeUndefined();
    expect(JSON.stringify(published)).not.toContain('plan000001');
    expect('targetSectionId' in published.nav.button).toBe(false);
    expect(siteSchema.safeParse(published).success).toBe(true);
  });

  it('keeps the plans app while its section is shown', () => {
    const published = publishedSite(siteSchema.parse({ ...base, apps: PLANS }));

    expect(published.apps.plans?.config.sectionId).toBe(PRICING);
    expect(ids(published)).toContain(PRICING);
  });

  it('keeps the plans app when another section is the one hidden', () => {
    const published = publishedSite(hide(siteSchema.parse({ ...base, apps: PLANS }), FAQ));

    expect(published.apps.plans?.enabled).toBe(true);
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

    const published = publishedSite(draft);

    expect(published.translations).toEqual({ en: { [`s.${CTA}.c.title`]: entry('Shown') } });
    expect(JSON.stringify(published)).not.toContain('Secreto');
  });

  it('drops the translations altogether when every entry belonged to a hidden section', () => {
    const draft = hide(
      withTranslations(base, { en: { [`s.${FAQ}.c.title`]: entry('Secret') } }),
      FAQ,
    );

    expect(publishedSite(draft).translations).toBeUndefined();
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

    expect(publishedSite(draft).translations).toEqual({
      en: { [`s.${longer}.c.title`]: entry('Other') },
    });
  });

  it('empties the page when every section is hidden', () => {
    expect(publishedSite(hide(base, ...ids(base))).sections).toEqual([]);
  });

  it('gives the same page when it runs twice', () => {
    const once = publishedSite(hide(withSecret(base), FAQ, CTA));

    expect(publishedSite(once)).toEqual(once);
  });

  it('does not change the draft it was given', () => {
    const draft = hide(withSecret(base), FAQ);
    const before = JSON.stringify(draft);

    publishedSite(draft);

    expect(JSON.stringify(draft)).toBe(before);
  });
});
