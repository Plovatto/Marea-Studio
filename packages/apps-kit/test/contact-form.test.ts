import { presetAnimation, sectionSchema, siteSchema, type Site } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import {
  APPS,
  disableApp,
  enableApp,
  releaseAppSection,
  setContactFormConfig,
} from '../src/index.ts';
import { base, contact, faq, fullPage, place, pricing } from './fixtures.ts';

const form = (id: string, patch: object = {}) =>
  sectionSchema.parse({
    ...faq,
    id,
    type: 'contact',
    content: { title: 'Talk to us', button: 'Send' },
    items: [{ id: 'field000001', label: 'Name', type: 'name', required: true }],
    hide: {},
    offsets: {},
    animation: presetAnimation('contact', 'padrao'),
    ...patch,
  });

const host = contact;
const spare = form('contactsec2');
const withoutHost: Site = {
  ...base,
  sections: base.sections.filter((section) => section.type !== 'contact'),
};

describe('enableApp for the contact form app', () => {
  it('links the contact section the page already has, with e-mail notice on', () => {
    const on = enableApp(base, 'contact_form', spare);

    expect(on.sections).toBe(base.sections);
    expect(on.apps.contact_form).toEqual({
      enabled: true,
      config: { sectionId: host.id, notify: true },
    });
    expect(on.apps.contact_form?.config).toEqual(APPS.contact_form.defaultConfig(host.id));
  });

  it('adds the contact section it is given when the page has none, in one step', () => {
    const on = enableApp(withoutHost, 'contact_form', spare);

    expect(on.sections.at(-1)).toBe(spare);
    expect(on.sections).toHaveLength(withoutHost.sections.length + 1);
    expect(on.apps.contact_form?.config.sectionId).toBe(spare.id);
    expect(siteSchema.safeParse(on).success).toBe(true);
  });

  it('refuses a section of another type and a full page', () => {
    expect(enableApp(withoutHost, 'contact_form', place)).toBe(withoutHost);
    const full = fullPage();

    expect(enableApp(full, 'contact_form', spare)).toBe(full);
  });

  it('prefers a visible contact section over a hidden one', () => {
    const hidden = form('contacthid1', { hidden: true });
    const site = { ...withoutHost, sections: [hidden, host] };

    expect(enableApp(site, 'contact_form', spare).apps.contact_form?.config.sectionId).toBe(
      host.id,
    );
  });

  it('is independent from the other hosted apps', () => {
    const all = enableApp(
      enableApp(enableApp(base, 'plans', pricing), 'location', place),
      'contact_form',
      spare,
    );

    expect(all.apps.plans?.config.sectionId).toBe(pricing.id);
    expect(all.apps.location?.config.sectionId).toBe(place.id);
    expect(all.apps.contact_form?.config.sectionId).toBe(host.id);
  });

  it('keeps the settings across off and on, and repeating does nothing', () => {
    const tuned = setContactFormConfig(enableApp(base, 'contact_form', spare), {
      notify: false,
    });
    const off = disableApp(tuned, 'contact_form');
    const again = enableApp(off, 'contact_form', spare);

    expect(off.apps.contact_form?.enabled).toBe(false);
    expect(again.apps.contact_form).toEqual({
      enabled: true,
      config: { sectionId: host.id, notify: false },
    });
    expect(enableApp(again, 'contact_form', spare)).toBe(again);
    expect(disableApp(off, 'contact_form')).toBe(off);
  });
});

describe('releaseAppSection for the contact form app', () => {
  it('drops the app when its section is removed, and only then', () => {
    const on = enableApp(base, 'contact_form', spare);

    expect(releaseAppSection(on, host.id).apps).toEqual({});
    expect(releaseAppSection(on, faq.id)).toBe(on);
  });

  it('leaves the other hosted apps alone', () => {
    const both = enableApp(enableApp(base, 'location', place), 'contact_form', spare);
    const released = releaseAppSection(both, host.id);

    expect(released.apps.contact_form).toBeUndefined();
    expect(released.apps.location).toBe(both.apps.location);
  });
});

describe('setContactFormConfig', () => {
  const on = enableApp(base, 'contact_form', spare);

  it('saves the notify flag and keeps the linked section', () => {
    const saved = setContactFormConfig(on, { notify: false });

    expect(saved.apps.contact_form?.config).toEqual({ sectionId: host.id, notify: false });
    expect(siteSchema.safeParse(saved).success).toBe(true);
  });

  it('returns the same site when nothing changes', () => {
    expect(setContactFormConfig(on, { notify: true })).toBe(on);
    const saved = setContactFormConfig(on, { notify: false });

    expect(setContactFormConfig(saved, { notify: false })).toBe(saved);
  });

  it('refuses a value that is not a boolean and keeps the site', () => {
    expect(setContactFormConfig(on, { notify: 'yes' } as unknown as { notify: boolean })).toBe(on);
  });

  it('does nothing while the app is off or was never on', () => {
    expect(setContactFormConfig(withoutHost, { notify: false })).toBe(withoutHost);
    const off = disableApp(on, 'contact_form');

    expect(setContactFormConfig(off, { notify: false })).toBe(off);
  });
});
