import { LIMITS, siteSchema, type Site } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import example from '../../schema/examples/basic-site.json' with { type: 'json' };
import { APPS, disableApp, enableApp, releaseAppSection, setLocationConfig } from '../src/index.ts';

const base = siteSchema.parse(example);
const faq = base.sections.find((section) => section.type === 'faq');
const pricing = base.sections.find((section) => section.type === 'pricing');
const place = base.sections.find((section) => section.type === 'map');
if (!faq || !pricing || !place) throw new Error('fixture');

const spare = { ...place, id: 'mapsection2' };
const withoutPlace: Site = {
  ...base,
  sections: base.sections.filter((section) => section.type !== 'map'),
};
const settings = { address: 'Rua A, 1', hours: 'Seg a sex, 9h', phone: '(11) 91234-5678' };

describe('enableApp for the location app', () => {
  it('links the map section the page already has, with nothing filled in', () => {
    const on = enableApp(base, 'location', place);

    expect(on.sections).toBe(base.sections);
    expect(on.apps.location).toEqual({
      enabled: true,
      config: { sectionId: place.id, address: '', hours: '', phone: '' },
    });
    expect(on.apps.location?.config).toEqual(APPS.location.defaultConfig(place.id));
  });

  it('adds the map section it is given when the page has none', () => {
    const on = enableApp(withoutPlace, 'location', spare);

    expect(on.sections.at(-1)).toBe(spare);
    expect(on.apps.location?.config.sectionId).toBe(spare.id);
    expect(siteSchema.safeParse(on).success).toBe(true);
  });

  it('refuses a section of another type and a full page', () => {
    expect(enableApp(withoutPlace, 'location', pricing)).toBe(withoutPlace);
    const full = {
      ...withoutPlace,
      sections: Array.from({ length: LIMITS.sections }, (_, index) => ({
        ...faq,
        id: `faqfiller${String(index).padStart(3, '0')}`,
      })),
    };

    expect(enableApp(full, 'location', spare)).toBe(full);
  });

  it('prefers a visible map section over a hidden one', () => {
    const hidden = { ...place, id: 'placehid001', hidden: true };
    const site = { ...base, sections: [hidden, place] };

    expect(enableApp(site, 'location', place).apps.location?.config.sectionId).toBe(place.id);
  });

  it('is independent from the plans app', () => {
    const both = enableApp(enableApp(base, 'plans', pricing), 'location', place);

    expect(both.apps.plans?.config.sectionId).toBe(pricing.id);
    expect(both.apps.location?.config.sectionId).toBe(place.id);
  });

  it('keeps the settings across off and on, and repeating does nothing', () => {
    const tuned = setLocationConfig(enableApp(base, 'location', place), settings);
    const off = disableApp(tuned, 'location');
    const again = enableApp(off, 'location', place);

    expect(off.apps.location?.enabled).toBe(false);
    expect(again.apps.location).toEqual({
      enabled: true,
      config: { sectionId: place.id, ...settings },
    });
    expect(enableApp(again, 'location', place)).toBe(again);
    expect(disableApp(off, 'location')).toBe(off);
  });
});

describe('releaseAppSection for the location app', () => {
  it('drops the app when its section is removed, and only then', () => {
    const on = enableApp(base, 'location', place);

    expect(releaseAppSection(on, place.id).apps).toEqual({});
    expect(releaseAppSection(on, faq.id)).toBe(on);
  });

  it('leaves the plans app alone', () => {
    const both = enableApp(enableApp(base, 'plans', pricing), 'location', place);
    const released = releaseAppSection(both, place.id);

    expect(released.apps.location).toBeUndefined();
    expect(released.apps.plans).toBe(both.apps.plans);
  });
});

describe('setLocationConfig', () => {
  const on = enableApp(base, 'location', place);

  it('saves valid settings and keeps the linked section', () => {
    const saved = setLocationConfig(on, settings);

    expect(saved.apps.location?.config).toEqual({ sectionId: place.id, ...settings });
    expect(siteSchema.safeParse(saved).success).toBe(true);
  });

  it('trims the texts it saves', () => {
    const saved = setLocationConfig(on, { ...settings, address: '  Rua A, 1  ' });

    expect(saved.apps.location?.config.address).toBe('Rua A, 1');
  });

  it('returns the same site when nothing changes', () => {
    const saved = setLocationConfig(on, settings);

    expect(setLocationConfig(saved, settings)).toBe(saved);
    expect(setLocationConfig(on, { address: '', hours: '', phone: '' })).toBe(on);
  });

  it.each([
    ['address too long', { address: 'a'.repeat(LIMITS.locationAddress + 1) }],
    ['hours too long', { hours: 'h'.repeat(LIMITS.locationHours + 1) }],
    ['phone with letters', { phone: 'call me' }],
    ['phone too short', { phone: '1234' }],
  ])('refuses %s and keeps the site', (_name, patch) => {
    expect(setLocationConfig(on, { ...settings, ...patch })).toBe(on);
  });

  it('does nothing while the app is off or was never on', () => {
    expect(setLocationConfig(base, settings)).toBe(base);
    const off = disableApp(on, 'location');

    expect(setLocationConfig(off, settings)).toBe(off);
  });
});
