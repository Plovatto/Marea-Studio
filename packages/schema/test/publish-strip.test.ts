import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import {
  hasVisibleSection,
  siteNeedsVisitorCheck,
  siteSchema,
  withoutDeadAppSections,
  type ContactFormConfig,
  type Site,
} from '../src/index.ts';

const base = siteSchema.parse({
  ...example,
  sections: example.sections.filter(
    (section) => section.type !== 'newsletter' && section.type !== 'booking',
  ),
});

const CONTACT = 'contactsec01';
const SECOND = 'contactsec02';

const contact = base.sections.find((section) => section.id === CONTACT);
if (contact?.type !== 'contact') throw new Error('fixture');

const second = { ...contact, id: SECOND };

const config = (sectionId = CONTACT): ContactFormConfig => ({ sectionId, notify: true });

const FREE_BUTTON = {
  id: 'freebutton1',
  kind: 'botao',
  x: 10,
  y: 10,
  w: 200,
  rot: 0,
  z: 1,
  opacity: 100,
  text: 'Write to us',
  size: 'm',
};

const draft = (apps: Site['apps'], target = CONTACT, extra: Site['sections'] = []): Site =>
  siteSchema.parse({
    ...base,
    nav: {
      ...base.nav,
      button: { text: 'Talk', targetSectionId: target },
      links: [
        { text: 'Contact', targetSectionId: target },
        { text: 'Home', targetSectionId: base.sections[0]?.id },
      ],
    },
    sections: [
      ...base.sections.map((section) => {
        if (section.id === base.sections[0]?.id) {
          return {
            ...section,
            free: [
              FREE_BUTTON,
              { ...FREE_BUTTON, id: 'freebutton2', targetSectionId: base.sections[1]?.id },
            ],
          };
        }
        return section.type === 'pricing'
          ? {
              ...section,
              items: section.items.map((plan, index) =>
                index === 0 ? { ...plan, button: { text: 'Ask', targetSectionId: target } } : plan,
              ),
            }
          : section;
      }),
      ...extra,
    ],
    apps,
  });

const withFreeTarget = (site: Site, target: string): Site => ({
  ...site,
  sections: site.sections.map((section, index) =>
    index === 0
      ? {
          ...section,
          free: section.free.map((element) =>
            element.kind === 'botao' && element.id === 'freebutton1'
              ? { ...element, targetSectionId: target }
              : element,
          ),
        }
      : section,
  ),
});

const ids = (site: Site) => site.sections.map((section) => section.id);

const planTargets = (site: Site) =>
  site.sections.flatMap((section) =>
    section.type === 'pricing' ? section.items.map((plan) => plan.button.targetSectionId) : [],
  );

describe('contact section at publish', () => {
  it('keeps everything when the app is on and hosts the only contact section', () => {
    const site = withFreeTarget(
      draft({ contact_form: { enabled: true, config: config() } }),
      CONTACT,
    );

    expect(withoutDeadAppSections(site)).toBe(site);
  });

  it('returns the same object when there is no contact section and no app', () => {
    const site = siteSchema.parse({
      ...base,
      sections: base.sections.filter((section) => section.type !== 'contact'),
    });

    expect(withoutDeadAppSections(site)).toBe(site);
  });

  it('removes the section and the app settings when the app is off', () => {
    const site = draft({ contact_form: { enabled: false, config: config() } });

    const published = withoutDeadAppSections(site);

    expect(ids(published)).not.toContain(CONTACT);
    expect(published.apps.contact_form).toBeUndefined();
    expect(Object.keys(published.apps)).toEqual([]);
    expect(siteSchema.safeParse(published).success).toBe(true);
  });

  it('removes the section when the app was never turned on', () => {
    const published = withoutDeadAppSections(draft({}));

    expect(ids(published)).not.toContain(CONTACT);
    expect(siteSchema.safeParse(published).success).toBe(true);
  });

  it('removes every target that points at the removed section', () => {
    const site = withFreeTarget(draft({}), CONTACT);

    const published = withoutDeadAppSections(site);

    expect(published.nav.links.map((link) => link.text)).toEqual(['Home']);
    expect(published.nav.button).toEqual({ text: 'Talk' });
    expect('targetSectionId' in published.nav.button).toBe(false);
    expect(planTargets(published)).not.toContain(CONTACT);
    expect(JSON.stringify(published)).not.toContain(CONTACT);
    expect(published.sections[0]?.free.map((element) => element.id)).toEqual(['freebutton2']);
  });

  it('keeps targets that point at other sections', () => {
    const published = withoutDeadAppSections(draft({}));

    expect(published.sections[0]?.free.map((element) => element.id)).toContain('freebutton2');
    expect(published.nav.links.map((link) => link.targetSectionId)).toEqual([base.sections[0]?.id]);
  });

  it('removes only the contact sections the app does not host', () => {
    const site = draft({ contact_form: { enabled: true, config: config() } }, SECOND, [second]);

    const published = withoutDeadAppSections(site);

    expect(ids(published)).toContain(CONTACT);
    expect(ids(published)).not.toContain(SECOND);
    expect(published.apps.contact_form?.config.sectionId).toBe(CONTACT);
    expect(published.nav.links.map((link) => link.text)).toEqual(['Home']);
    expect(siteSchema.safeParse(published).success).toBe(true);
  });

  it('keeps the hosted section when the app points at the second one', () => {
    const site = draft({ contact_form: { enabled: true, config: config(SECOND) } }, CONTACT, [
      second,
    ]);

    const published = withoutDeadAppSections(site);

    expect(ids(published)).toContain(SECOND);
    expect(ids(published)).not.toContain(CONTACT);
  });

  it('does not change the draft it was given', () => {
    const site = draft({});
    const before = JSON.stringify(site);

    withoutDeadAppSections(site);

    expect(JSON.stringify(site)).toBe(before);
  });

  it('agrees with the publish button: a stripped page has a visible section exactly when the draft has', () => {
    const only = (apps: Site['apps']): Site =>
      siteSchema.parse({
        ...draft(apps),
        sections: [
          ...base.sections
            .filter((section) => section.type !== 'contact')
            .map((section) => ({ ...section, hidden: true })),
          contact,
        ],
        nav: { ...base.nav, links: [], button: { text: 'Talk' } },
      });
    const hosted = only({ contact_form: { enabled: true, config: config() } });
    const off = only({ contact_form: { enabled: false, config: config() } });

    expect(hasVisibleSection(hosted)).toBe(true);
    expect(hasVisibleSection(withoutDeadAppSections(hosted))).toBe(true);
    expect(hasVisibleSection(off)).toBe(false);
    expect(hasVisibleSection(withoutDeadAppSections(off))).toBe(false);
  });

  it('needs no visitor check on a page where the app is gone', () => {
    const off = draft({ contact_form: { enabled: false, config: config() } });
    const on = draft({ contact_form: { enabled: true, config: config() } });

    expect(siteNeedsVisitorCheck(withoutDeadAppSections(off).apps)).toBe(false);
    expect(siteNeedsVisitorCheck(withoutDeadAppSections(on).apps)).toBe(true);
  });
});
