import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import {
  collectAllFields,
  collectFields,
  languagePage,
  mergeTranslations,
  planTranslation,
  SECTION_KEYS,
  publishedSite,
  siteSchema,
  sourceHashOf,
  withoutHiddenSections,
  type Site,
  type Translations,
} from '../src/index.ts';
import { SECTION_PARTS } from '../src/section.ts';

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

describe('what hidden items took with them', () => {
  const ADDRESS = 'Rua Secreta 1, Centro';
  const HOURS = 'Secret hours: 9 to 18';
  const PHONE = '+55 11 91234-5678';
  const IMAGE = 'sites/secretsite/img/aaaaaaaaaaaa.png';

  const MAP_APP: Site['apps'] = {
    location: {
      enabled: true,
      config: { sectionId: 'mapsection1', address: ADDRESS, hours: HOURS, phone: PHONE },
    },
  };

  const CONTACT_APP: Site['apps'] = {
    contact_form: { enabled: true, config: { sectionId: 'contactsec01', notify: true } },
  };

  const patchSection = (site: Site, id: string, patch: object): Site =>
    siteSchema.parse({
      ...site,
      sections: site.sections.map((section) =>
        section.id === id ? { ...section, ...patch } : section,
      ),
    });

  const contacted = siteSchema.parse({
    ...example,
    apps: CONTACT_APP,
    sections: example.sections.filter(
      (section) => section.type !== 'newsletter' && section.type !== 'booking',
    ),
  });

  const sectionOf = (site: Site, id: string) => site.sections.find((section) => section.id === id);

  describe('a map', () => {
    const draft = patchSection(siteSchema.parse({ ...base, apps: MAP_APP }), 'mapsection1', {
      hide: { itens: true },
    });

    it('sends no address, phone or hours and keeps the heading', () => {
      const page = withoutHiddenSections(draft);
      const text = JSON.stringify(page);

      for (const secret of [ADDRESS, HOURS, PHONE]) expect(text).not.toContain(secret);
      expect(page.apps.location).toBeUndefined();
      expect(sectionOf(page, 'mapsection1')?.content.title).toBe('Onde nos encontrar');
    });

    it('drops the translated hours', () => {
      const page = withoutHiddenSections(
        withTranslations(draft, {
          en: { 'apps.location.config.hours': entry(HOURS), 's.hero000001.c.title': entry('Hi') },
        }),
      );

      expect(page.translations).toEqual({ en: { 's.hero000001.c.title': entry('Hi') } });
    });

    it('keeps the place while the map shows it', () => {
      const shown = siteSchema.parse({ ...base, apps: MAP_APP });

      expect(withoutHiddenSections(shown)).toBe(shown);
    });

    it('leaves the published copy with the place for the owner panel', () => {
      expect(publishedSite(draft).apps.location?.config.address).toBe(ADDRESS);
    });
  });

  it('sends no billing or trial of the plans when the plan list is hidden', () => {
    const plans: Site['apps'] = {
      plans: {
        enabled: true,
        config: {
          sectionId: PRICING,
          billing: { cycle: 'ambos', annualDiscount: 17 },
          trial: { on: true, days: 9, askCard: false },
          rules: { reminder: true, selfCancel: true, planChange: true },
        },
      },
    };
    const draft = patchSection(siteSchema.parse({ ...base, apps: plans }), PRICING, {
      hide: { itens: true },
    });

    const page = withoutHiddenSections(draft);

    expect(page.apps.plans).toBeUndefined();
    expect(publishedSite(draft).apps.plans?.config.trial).toEqual({
      on: true,
      days: 9,
      askCard: false,
    });
  });

  describe('a contact form', () => {
    const draft = patchSection(contacted, 'contactsec01', { hide: { itens: true } });

    it('sends no fields and keeps the heading and the app', () => {
      const page = withoutHiddenSections(draft);

      expect(sectionOf(page, 'contactsec01')?.items).toEqual([]);
      expect(sectionOf(page, 'contactsec01')?.content.title).toBe('Fale com a gente');
      expect(page.apps.contact_form).toBeDefined();
      expect(JSON.stringify(page)).not.toContain('contactfld2');
    });

    it('sends the fields while they are shown', () => {
      expect(sectionOf(withoutHiddenSections(contacted), 'contactsec01')?.items).toHaveLength(3);
    });
  });

  it('blanks the prize of a scratch card whose content is hidden', () => {
    const draft = withTranslations(patchSection(base, 'scratch0001', { hide: { itens: true } }), {
      en: {
        's.scratch0001.c.reveal': entry('10% OFF'),
        's.scratch0001.c.title': entry('Scratch'),
      },
    });

    const page = withoutHiddenSections(draft);

    expect(JSON.stringify(page)).not.toContain('BEMVINDO10');
    expect(page.translations).toEqual({ en: { 's.scratch0001.c.title': entry('Scratch') } });
    expect(sectionOf(page, 'scratch0001')?.content.title).toBe('Raspe e ganhe');
  });

  it('blanks the labels and images of a before and after whose content is hidden', () => {
    const draft = patchSection(base, 'compare0001', {
      hide: { itens: true },
      content: {
        title: 'Antes e depois',
        before: 'Antes',
        after: 'Depois',
        position: 50,
        beforeImage: { key: IMAGE, alt: 'secret before' },
        afterImage: { key: IMAGE, alt: 'secret after' },
      },
    });

    const text = JSON.stringify(withoutHiddenSections(draft));

    expect(text).not.toContain('secret');
    expect(text).not.toContain(IMAGE);
    expect(text).toContain('Antes e depois');
  });

  it('blanks the end text and moves the target of a countdown whose content is hidden', () => {
    const draft = patchSection(base, 'countdown01', { hide: { itens: true } });

    const content = sectionOf(withoutHiddenSections(draft), 'countdown01')?.content;

    expect(JSON.stringify(content)).not.toContain('Já começou');
    expect(JSON.stringify(content)).not.toContain('2030');
  });

  it('keeps the content of the sections that hide something else', () => {
    const draft = patchSection(base, 'scratch0001', { hide: { titulo: true } });

    expect(withoutHiddenSections(draft)).toBe(draft);
  });

  it('forgets the positions of items that are gone and keeps those of the heading', () => {
    const draft = patchSection(base, PRICING, {
      hide: { itens: true },
      offsets: { titulo: { x: 3, y: 4 }, plan000001: { x: 5, y: 6 } },
    });

    expect(sectionOf(withoutHiddenSections(draft), PRICING)?.offsets).toEqual({
      titulo: { x: 3, y: 4 },
    });
  });

  it('keeps the positions of items that are shown', () => {
    const draft = patchSection(base, PRICING, { offsets: { plan000001: { x: 5, y: 6 } } });

    expect(withoutHiddenSections(draft)).toBe(draft);
  });
});

describe('hidden sections and translation', () => {
  const fieldIds = (site: Site) => collectFields(site, []).map((field) => field.id);

  it('sends the text of a visible section to the model', () => {
    expect(fieldIds(withSecret(base))).toContain(`s.${FAQ}.c.title`);
  });

  it('never sends the words of a hidden section to the model', () => {
    const draft = hide(withSecret(base), FAQ);

    const fields = collectFields(draft, []);

    expect(fields.some((field) => field.text.includes(SECRET))).toBe(false);
    expect(fields.some((field) => field.id.startsWith(`s.${FAQ}.`))).toBe(false);
  });

  it('keeps the text of the other sections', () => {
    const hidden = fieldIds(hide(base, FAQ));

    const kept = fieldIds(base).filter((id) => !id.startsWith('nav.links.'));
    expect(hidden.filter((id) => !id.startsWith('nav.links.'))).toEqual(
      kept.filter((id) => !id.startsWith(`s.${FAQ}.`)),
    );
  });

  it('does not send a menu link that points at a hidden section', () => {
    const draft = siteSchema.parse({
      ...hide(base, FAQ),
      nav: {
        ...base.nav,
        links: [
          { text: 'Visible link', targetSectionId: 'hero000001' },
          { text: 'Secret link', targetSectionId: FAQ },
        ],
      },
    });

    const ids = fieldIds(draft);

    expect(ids).toContain('nav.links.0.text');
    expect(ids).not.toContain('nav.links.1.text');
  });

  const withheld = (draft: Site) => {
    const sent = new Set(fieldIds(draft));
    return collectAllFields(draft, [])
      .map((field) => field.id)
      .filter((id) => !sent.has(id));
  };

  const patch = (site: Site, id: string, change: object): Site =>
    siteSchema.parse({
      ...site,
      sections: site.sections.map((section) =>
        section.id === id ? { ...section, ...change } : section,
      ),
    });

  it('keeps the owner entries of a hidden section through a merge and sends nothing when it returns', () => {
    const field = `s.${FAQ}.c.title`;
    const manual = {
      text: 'Owner wording',
      sourceHash: sourceHashOf(SECRET),
      status: 'manual' as const,
    };
    const shown = withTranslations(withSecret(base), { en: { [field]: manual } });

    const merged = mergeTranslations(hide(shown, FAQ), {}).site;
    const returned = siteSchema.parse({
      ...merged,
      sections: merged.sections.map((section) => ({ ...section, hidden: false })),
    });
    const plan = planTranslation(
      collectFields(returned, []),
      returned.translations?.en,
      collectAllFields(returned, []),
    );

    expect(merged.translations?.en?.[field]).toEqual(manual);
    expect(plan.send.some((item) => item.id === field)).toBe(false);
    expect(plan.drop).not.toContain(field);
  });

  it('does not plan to drop the entries of a hidden section', () => {
    const field = `s.${FAQ}.c.title`;
    const stored = withTranslations(hide(withSecret(base), FAQ), { en: { [field]: entry('x') } });

    const plan = planTranslation(
      collectFields(stored, []),
      stored.translations?.en,
      collectAllFields(stored, []),
    );

    expect(plan.send.some((item) => item.id.startsWith(`s.${FAQ}.`))).toBe(false);
    expect(plan.drop).not.toContain(field);
  });

  it('does not send a menu button that points at a hidden section', () => {
    const draft = siteSchema.parse({
      ...hide(base, FAQ),
      nav: { ...base.nav, button: { text: 'Secret button', targetSectionId: FAQ } },
    });

    expect(withheld(draft)).toContain('nav.button.text');
  });

  it('does not send a free button or a plan button that points at a hidden section', () => {
    const freeButton = {
      id: 'freebutton1',
      kind: 'botao',
      x: 10,
      y: 10,
      w: 200,
      rot: 0,
      z: 1,
      opacity: 100,
      text: 'Secret free',
      size: 'm',
      targetSectionId: FAQ,
    };
    const pricing = base.sections.find((section) => section.id === PRICING);
    const plans = (pricing?.items ?? []).map((plan, index) =>
      index === 0 ? { ...plan, button: { text: 'Secret plan', targetSectionId: FAQ } } : plan,
    );
    const draft = patch(patch(hide(base, FAQ), 'hero000001', { free: [freeButton] }), PRICING, {
      items: plans,
    });

    const gone = withheld(draft);

    expect(gone.some((id) => id.startsWith('s.hero000001.f.freebutton1.'))).toBe(true);
    expect(gone.some((id) => id.startsWith('s.pricing0001.i.plan000001.button.'))).toBe(true);
  });

  it('does not send the hours of a map that is hidden', () => {
    const map = siteSchema.parse({
      ...base,
      apps: {
        location: {
          enabled: true,
          config: { sectionId: 'mapsection1', address: 'Rua 1', hours: 'Secret hours', phone: '' },
        },
      },
    });

    expect(withheld(map)).toEqual([]);
    expect(withheld(hide(map, 'mapsection1'))).toContain('apps.location.config.hours');
  });

  it.each([
    ['scratch0001', 'c.reveal'],
    ['compare0001', 'c.before'],
    ['compare0001', 'c.after'],
    ['countdown01', 'c.endText'],
  ])('does not send %s %s when its content is hidden', (id, path) => {
    const draft = patch(base, id, { hide: { itens: true } });

    expect(withheld(draft)).toContain(`s.${id}.${path}`);
  });

  it('does not send the items of a section whose items are hidden and keeps its heading', () => {
    const draft = patch(base, PRICING, { hide: { itens: true } });

    const gone = withheld(draft);

    expect(gone.some((id) => id.startsWith(`s.${PRICING}.i.`))).toBe(true);
    expect(gone).not.toContain(`s.${PRICING}.c.title`);
    expect(fieldIds(draft)).toContain(`s.${PRICING}.c.title`);
  });

  it('sends nothing of any section when every section is hidden', () => {
    const draft = hide(base, ...ids(base));

    expect(fieldIds(draft).filter((id) => id.startsWith('s.'))).toEqual([]);
  });

  it('leaves no translated word of a hidden section on the language page', () => {
    const field = `s.${FAQ}.c.title`;
    const stored = withTranslations(hide(withSecret(base), FAQ), {
      en: { [field]: { ...entry('Translated secret'), sourceHash: sourceHashOf(SECRET) } },
    });

    const page = languagePage(stored, 'en');

    expect(JSON.stringify(page.sections.find((section) => section.id === FAQ))).not.toContain(
      'Translated secret',
    );
  });
});

describe('content of sections whose items are hidden', () => {
  const full = siteSchema.parse(example);

  const itemsHidden = (site: Site, ...only: string[]): Site =>
    siteSchema.parse({
      ...site,
      sections: site.sections.map((section) =>
        only.includes(section.id)
          ? { ...section, hide: { ...section.hide, itens: true } }
          : section,
      ),
    });

  const sectionOf = (site: Site, id: string) => site.sections.find((section) => section.id === id);

  const contentOf = (site: Site, id: string): Record<string, unknown> => ({
    ...sectionOf(site, id)?.content,
  });

  const FORMS = [
    ['contactsec01', ['button']],
    ['newslettr01', ['button', 'consent']],
    ['bookingsec1', ['button']],
  ] as const;

  it.each(FORMS)('sends no form text of %s whose items are hidden', (id, keys) => {
    const draft = itemsHidden(full, id);

    const content = contentOf(withoutHiddenSections(draft), id);

    for (const key of keys) {
      expect(content[key]).toBe('');
    }
    expect(content.title).toBe(contentOf(draft, id).title);
  });

  it.each(FORMS)('keeps the form text of %s while its items are shown', (id) => {
    expect(withoutHiddenSections(full)).toBe(full);
    expect(contentOf(withoutHiddenSections(itemsHidden(full, 'faq0000001')), id)).toEqual(
      contentOf(full, id),
    );
  });

  it('keeps the form text of the draft for the private published copy', () => {
    const draft = itemsHidden(full, 'newslettr01');

    withoutHiddenSections(draft);

    expect(contentOf(draft, 'newslettr01').consent).toBe(contentOf(full, 'newslettr01').consent);
  });

  it('gives the same page when it runs twice', () => {
    const once = withoutHiddenSections(itemsHidden(full, 'contactsec01', 'newslettr01'));

    expect(withoutHiddenSections(once)).toEqual(once);
  });

  it.each([
    ['contactsec01', ['button']],
    ['newslettr01', ['button', 'consent']],
  ])('still sends the form text of %s to the translation model', (id, keys) => {
    const hosted = siteSchema.parse({
      ...full,
      apps: {
        contact_form: { enabled: true, config: { sectionId: 'contactsec01', notify: true } },
        mailing_list: { enabled: true, config: { sectionId: 'newslettr01' } },
      },
    });
    const sent = collectFields(itemsHidden(hosted, id), []).map((field) => field.id);

    for (const key of keys) expect(sent).toContain(`s.${id}.c.${key}`);
  });

  it('drops the translations of the form text and keeps the heading ones', () => {
    const draft = withTranslations(itemsHidden(full, 'newslettr01'), {
      en: {
        's.newslettr01.c.consent': entry('Secret consent'),
        's.newslettr01.c.button': entry('Secret button'),
        's.newslettr01.c.title': entry('Heading'),
      },
    });

    expect(withoutHiddenSections(draft).translations).toEqual({
      en: { 's.newslettr01.c.title': entry('Heading') },
    });
  });

  it.each([
    ['compare0001', 'before', 'Secret before'],
    ['compare0001', 'after', 'Secret after'],
    ['countdown01', 'endText', 'Secret end text'],
  ])('sends no %s %s of hidden content, in the page or the translations', (id, key, text) => {
    const moved = siteSchema.parse({
      ...full,
      sections: full.sections.map((section) =>
        section.id === id ? { ...section, content: { ...section.content, [key]: text } } : section,
      ),
    });
    const draft = withTranslations(itemsHidden(moved, id), {
      en: { [`s.${id}.c.${key}`]: entry(`Translated ${text}`) },
    });

    const page = withoutHiddenSections(draft);

    expect(JSON.stringify(page)).not.toContain(text);
    expect(page.translations).toBeUndefined();
  });

  it('handles sections whose optional content is absent', () => {
    const draft = itemsHidden(full, 'compare0001');

    expect(contentOf(draft, 'compare0001').beforeImage).toBeUndefined();
    expect(() => withoutHiddenSections(draft)).not.toThrow();
  });

  const PUBLIC_KEYS: Record<string, readonly string[]> = {
    before_after: ['position'],
    countdown: ['ended'],
  };

  const IMAGE = { key: 'sites/secretsite/img/aaaaaaaaaaaa.png', alt: 'secret' };

  const filled = siteSchema.parse({
    ...full,
    sections: full.sections.map((section) =>
      section.type === 'before_after'
        ? {
            ...section,
            content: { ...section.content, beforeImage: IMAGE, afterImage: IMAGE },
          }
        : section,
    ),
  });

  const listing = filled.sections
    .filter((section) => SECTION_PARTS[section.type]?.includes('itens'))
    .map((section) => [section.type, section.id] as const);

  it('lists every section type that carries item content', () => {
    expect(listing.map(([type]) => type)).toEqual(
      expect.arrayContaining([
        'contact',
        'newsletter',
        'booking',
        'scratch_card',
        'before_after',
        'countdown',
      ]),
    );
  });

  it.each(listing)(
    'classifies every content field of a %s section as public or withheld',
    (type, id) => {
      const before = contentOf(filled, id);
      const after = contentOf(withoutHiddenSections(itemsHidden(filled, id)), id);
      const unclassified = (SECTION_KEYS.get(type)?.content.all ?? []).filter(
        (key) =>
          JSON.stringify(after[key]) === JSON.stringify(before[key]) &&
          !['title', 'subtitle'].includes(key) &&
          !(PUBLIC_KEYS[type] ?? []).includes(key),
      );

      expect(unclassified).toEqual([]);
    },
  );

  it.each(Object.entries(PUBLIC_KEYS))(
    'keeps every public key of a %s section unchanged and present in the schema',
    (type, keys) => {
      const id = listing.find(([listed]) => listed === type)?.[1] ?? '';
      const before = contentOf(filled, id);
      const after = contentOf(withoutHiddenSections(itemsHidden(filled, id)), id);

      for (const key of keys) {
        expect(SECTION_KEYS.get(type)?.content.all).toContain(key);
        expect(after[key]).toEqual(before[key]);
      }
    },
  );
});
