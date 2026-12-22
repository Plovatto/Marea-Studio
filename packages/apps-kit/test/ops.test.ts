import { LIMITS, siteSchema, type Site } from '@marea/schema';
import example from '../../schema/examples/basic-site.json' with { type: 'json' };
import { describe, expect, it } from 'vitest';
import { APPS, disableApp, enableApp, releaseAppSection, setPlansConfig } from '../src/index.ts';

const base = siteSchema.parse(example);
const pricing = base.sections.find((section) => section.type === 'pricing');
const hero = base.sections.find((section) => section.type === 'hero');
if (!pricing || !hero) throw new Error('fixture');
const spare = { ...pricing, id: 'pricing0002' };
const without = (site: Site): Site => {
  const button = { ...site.nav.button };
  delete button.targetSectionId;
  return {
    ...site,
    sections: site.sections.filter((section) => section.type !== 'pricing'),
    nav: { ...site.nav, button, links: [] },
  };
};

describe('enableApp', () => {
  it('links the pricing section the page already has, without adding another', () => {
    const on = enableApp(base, 'plans', spare);

    expect(on.sections).toBe(base.sections);
    expect(on.apps.plans).toEqual({ enabled: true, config: APPS.plans.defaultConfig(pricing.id) });
    expect(siteSchema.safeParse(on).success).toBe(true);
  });

  it('adds the given section when the page has none', () => {
    const on = enableApp(without(base), 'plans', spare);

    expect(on.sections.at(-1)).toBe(spare);
    expect(on.apps.plans?.config.sectionId).toBe('pricing0002');
    expect(siteSchema.safeParse(on).success).toBe(true);
  });

  it('refuses a section of the wrong type and a full page', () => {
    const bare = without(base);

    expect(enableApp(bare, 'plans', hero)).toBe(bare);
    const full = {
      ...bare,
      sections: Array.from({ length: LIMITS.sections }, (_, index) => ({
        ...hero,
        id: `hero${String(index).padStart(6, '0')}`,
      })),
    };

    expect(enableApp(full, 'plans', spare)).toBe(full);
  });

  it('turns an existing entry back on and keeps its settings', () => {
    const tuned = enableApp(base, 'plans', spare);
    const entry = tuned.apps.plans;
    if (!entry) throw new Error('entry');
    const custom = { ...entry.config, trial: { on: true as const, days: 7, askCard: true } };
    const off = disableApp(
      { ...tuned, apps: { plans: { enabled: true, config: custom } } },
      'plans',
    );
    const again = enableApp(off, 'plans', spare);

    expect(off.apps.plans?.enabled).toBe(false);
    expect(again.apps.plans).toEqual({ enabled: true, config: custom });
    expect(again.sections).toBe(off.sections);
  });
});

describe('enableApp repeated or with several pricing sections', () => {
  it('returns the same site when the app is already on', () => {
    const on = enableApp(base, 'plans', spare);

    expect(enableApp(on, 'plans', spare)).toBe(on);
  });

  it('prefers a visible pricing section over a hidden one', () => {
    const hidden = { ...pricing, hidden: true };
    const visible = { ...pricing, id: 'pricing0003' };
    const site = { ...base, sections: [hidden, visible] };
    const on = enableApp(site, 'plans', spare);

    expect(on.apps.plans?.config.sectionId).toBe('pricing0003');
  });
});

describe('disableApp', () => {
  it('does nothing when the app is off or was never turned on', () => {
    expect(disableApp(base, 'plans')).toBe(base);
    const off = disableApp(enableApp(base, 'plans', spare), 'plans');

    expect(disableApp(off, 'plans')).toBe(off);
  });

  it('only turns the translation app off and keeps its config', () => {
    const config = { languages: ['en' as const], switcher: 'footer' as const, doNotTranslate: [] };
    const on = { ...base, apps: { translation: { enabled: true, config } } };

    expect(disableApp(on, 'translation').apps).toEqual({ translation: { enabled: false, config } });
  });
});

describe('releaseAppSection', () => {
  it('drops the app that lives in the removed section only', () => {
    const on = enableApp(base, 'plans', spare);

    expect(releaseAppSection(on, pricing.id).apps).toEqual({});
    expect(releaseAppSection(on, hero.id).apps).toEqual(on.apps);
  });

  it('keeps the translation app, which has no section', () => {
    const translation = {
      enabled: true,
      config: { languages: ['en' as const], switcher: 'top' as const, doNotTranslate: [] },
    };
    const on = { ...enableApp(base, 'plans', spare), apps: { translation } };

    expect(releaseAppSection(on, pricing.id).apps).toEqual({ translation });
  });
});

describe('setPlansConfig', () => {
  const on = enableApp(base, 'plans', spare);
  const settings = {
    billing: { cycle: 'ambos', annualDiscount: 20 },
    trial: { on: true, days: 14, askCard: true },
    rules: { reminder: false, selfCancel: true, planChange: false },
  } as const;

  it('saves valid settings and keeps the linked section', () => {
    const next = setPlansConfig(on, settings);

    expect(next.apps.plans).toEqual({
      enabled: true,
      config: { sectionId: pricing.id, ...settings },
    });
    expect(siteSchema.safeParse(next).success).toBe(true);
  });

  it('returns the same site when nothing changes', () => {
    const { billing, trial, rules } = APPS.plans.defaultConfig(pricing.id);

    expect(setPlansConfig(on, { billing, trial, rules })).toBe(on);
    const next = setPlansConfig(on, settings);

    expect(setPlansConfig(next, settings)).toBe(next);
  });

  it('refuses an app that is off, missing or given broken settings', () => {
    expect(setPlansConfig(base, settings)).toBe(base);
    const off = disableApp(on, 'plans');

    expect(setPlansConfig(off, settings)).toBe(off);
    expect(
      setPlansConfig(on, { ...settings, billing: { cycle: 'anual', annualDiscount: 10 } }),
    ).toBe(on);
    expect(
      setPlansConfig(on, {
        ...settings,
        trial: { on: true, days: LIMITS.trialDays + 1, askCard: false },
      }),
    ).toBe(on);
    expect(setPlansConfig(on, { ...settings, trial: { on: true, days: 0, askCard: false } })).toBe(
      on,
    );
  });
});
