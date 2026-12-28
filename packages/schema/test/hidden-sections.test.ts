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

  describe('what pointed at the hidden section', () => {
    const BLACK = 'Black Friday minus 50 percent';
    const FREE_BUTTON = {
      id: 'freebutton1',
      kind: 'botao',
      x: 10,
      y: 10,
      w: 200,
      rot: 0,
      z: 1,
      opacity: 100,
      text: BLACK,
      size: 'm',
      targetSectionId: FAQ,
    };
    const pointing = (): Site =>
      siteSchema.parse({
        ...base,
        nav: {
          ...base.nav,
          button: { text: BLACK, targetSectionId: FAQ },
          links: [
            { text: 'Top', targetSectionId: 'hero000001' },
            { text: BLACK, targetSectionId: FAQ },
            { text: 'Plans', targetSectionId: PRICING },
          ],
        },
        sections: base.sections.map((section) => {
          if (section.id === 'hero000001') return { ...section, free: [FREE_BUTTON] };
          return section.type === 'pricing'
            ? {
                ...section,
                items: section.items.map((plan, index) =>
                  index === 0 ? { ...plan, button: { text: BLACK, targetSectionId: FAQ } } : plan,
                ),
              }
            : section;
        }),
      });

    it('leaves no text of the links, buttons and plan buttons that led to it', () => {
      const page = withoutHiddenSections(hide(pointing(), FAQ));

      expect(JSON.stringify(page)).not.toContain(BLACK);
      expect(page.nav.links.map((link) => link.text)).toEqual(['Top', 'Plans']);
      expect(page.sections[0]?.free).toEqual([]);
    });

    it('keeps the links and buttons that lead to a section that stays', () => {
      const page = withoutHiddenSections(hide(pointing(), CTA));

      expect(page.nav.links.map((link) => link.text)).toEqual(['Top', BLACK, 'Plans']);
      expect(page.nav.button.text).toBe(BLACK);
      expect(page.sections[0]?.free.map((element) => element.id)).toEqual(['freebutton1']);
    });

    it('drops the translations of what it removed and keeps the others', () => {
      const draft = hide(
        withTranslations(pointing(), {
          en: {
            'nav.links.0.text': entry('Top'),
            'nav.links.1.text': entry(BLACK),
            'nav.button.text': entry(BLACK),
            's.hero000001.f.freebutton1.text': entry(BLACK),
            's.pricing0001.i.plan000001.button.text': entry(BLACK),
            's.pricing0001.i.plan000002.button.text': entry('Talk'),
          },
        }),
        FAQ,
      );

      const page = withoutHiddenSections(draft);

      expect(page.translations).toEqual({
        en: {
          'nav.links.0.text': entry('Top'),
          's.pricing0001.i.plan000002.button.text': entry('Talk'),
        },
      });
    });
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

describe('hidden items on the public page', () => {
  const hideParts = (site: Site, id: string, parts: Record<string, boolean>): Site =>
    siteSchema.parse({
      ...site,
      sections: site.sections.map((section) =>
        section.id === id ? { ...section, hide: { ...section.hide, ...parts } } : section,
      ),
    });

  const itemsOf = (site: Site, id: string) =>
    site.sections.find((section) => section.id === id)?.items;

  const listed = base.sections.filter((section) => section.items.length > 0);

  it('covers every section type that lists items', () => {
    expect(listed.map((section) => section.type)).toEqual(
      expect.arrayContaining(['benefits', 'pricing', 'faq', 'prize_wheel', 'carousel']),
    );
  });

  it.each(listed.map((section) => [section.type, section.id] as const))(
    'sends no items of a %s section whose items are hidden',
    (_type, id) => {
      const draft = hideParts(base, id, { itens: true });

      const page = withoutHiddenSections(draft);

      expect(itemsOf(page, id)).toEqual([]);
      expect(itemsOf(draft, id)).toEqual(itemsOf(base, id));
    },
  );

  it('keeps the heading of the section whose items are hidden', () => {
    const page = withoutHiddenSections(hideParts(withSecret(base), FAQ, { itens: true }));

    expect(JSON.stringify(page)).toContain(SECRET);
  });

  it('keeps the plans of a pricing section that hides something else', () => {
    const draft = hideParts(base, PRICING, { titulo: true, botoes: true, itens: false });

    expect(withoutHiddenSections(draft)).toBe(draft);
  });

  it('keeps the items of the other sections', () => {
    const page = withoutHiddenSections(hideParts(base, PRICING, { itens: true }));

    expect(itemsOf(page, FAQ)).toEqual(itemsOf(base, FAQ));
    expect(itemsOf(page, PRICING)).toEqual([]);
  });

  it('never shows the plan of a pricing section hidden by both ways', () => {
    const draft = hide(hideParts(base, PRICING, { itens: true }), PRICING);

    const page = withoutHiddenSections(draft);

    expect(ids(page)).not.toContain(PRICING);
    expect(JSON.stringify(page)).not.toContain('plan000001');
  });

  it('drops the translations of the hidden items and keeps the section heading', () => {
    const draft = hideParts(
      withTranslations(base, {
        en: {
          's.pricing0001.c.title': entry('Prices'),
          's.pricing0001.i.plan000001.name': entry(SECRET),
          's.pricing0001.i.plan000001.button.text': entry(SECRET),
          's.faq0000001.i.ques000001.question': entry('Why'),
        },
      }),
      PRICING,
      { itens: true },
    );

    const page = withoutHiddenSections(draft);

    expect(page.translations).toEqual({
      en: {
        's.pricing0001.c.title': entry('Prices'),
        's.faq0000001.i.ques000001.question': entry('Why'),
      },
    });
    expect(JSON.stringify(page)).not.toContain(SECRET);
  });

  it('gives the same page when it runs twice', () => {
    const once = withoutHiddenSections(hideParts(base, PRICING, { itens: true }));

    expect(withoutHiddenSections(once)).toEqual(once);
  });

  it('leaves the published copy whole for the owner panel', () => {
    const draft = hideParts(base, PRICING, { itens: true });

    expect(itemsOf(publishedSite(draft), PRICING)).toEqual(itemsOf(base, PRICING));
  });
});
