import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import {
  LIMITS,
  planFitsApp,
  siteRulesHold,
  siteSchema,
  yearlyAmountMinor,
  type Site,
} from '../src/index.ts';

const base = siteSchema.parse(example);

const config = (overrides: Record<string, unknown> = {}) => ({
  sectionId: 'pricing0001',
  billing: { cycle: 'mensal', annualDiscount: 0 },
  trial: { on: false },
  rules: { reminder: true, selfCancel: true, planChange: true },
  ...overrides,
});

const withApps = (apps: unknown, sections: Site['sections'] = base.sections) => ({
  ...base,
  sections,
  apps,
});

const plans = (overrides?: Record<string, unknown>) => ({
  plans: { enabled: true, config: config(overrides) },
});

const accepted = (apps: unknown) => siteSchema.safeParse(withApps(apps)).success;

describe('apps in the site', () => {
  it('keeps reading a site saved without apps', () => {
    expect(base.apps).toEqual({});
    expect(accepted({})).toBe(true);
  });

  it('accepts the plans app on, and off with its config kept', () => {
    expect(accepted(plans())).toBe(true);
    expect(accepted({ plans: { enabled: false, config: config() } })).toBe(true);
  });

  it('refuses unknown apps and unknown fields at every level', () => {
    expect(accepted({ booking: { enabled: true, config: {} } })).toBe(false);
    expect(accepted({ plans: { enabled: true, config: config(), extra: 1 } })).toBe(false);
    expect(accepted(plans({ extra: 1 }))).toBe(false);
    expect(
      accepted(plans({ rules: { reminder: true, selfCancel: true, planChange: true, x: 1 } })),
    ).toBe(false);
    expect(accepted({ plans: { config: config() } })).toBe(false);
    expect(accepted({ plans: { enabled: 'yes', config: config() } })).toBe(false);
  });

  it('allows a trial only with its days and card choice', () => {
    expect(accepted(plans({ trial: { on: true, days: 14, askCard: false } }))).toBe(true);
    expect(accepted(plans({ trial: { on: true } }))).toBe(false);
    expect(accepted(plans({ trial: { on: true, days: 0, askCard: true } }))).toBe(false);
    expect(accepted(plans({ trial: { on: true, days: LIMITS.trialDays, askCard: true } }))).toBe(
      true,
    );
    expect(
      accepted(plans({ trial: { on: true, days: LIMITS.trialDays + 1, askCard: true } })),
    ).toBe(false);
    expect(accepted(plans({ trial: { on: true, days: 1.5, askCard: true } }))).toBe(false);
    expect(accepted(plans({ trial: { on: false, days: 7 } }))).toBe(false);
  });

  it('allows a yearly discount only when both cycles are offered', () => {
    const billing = (cycle: string, annualDiscount: number) =>
      plans({ billing: { cycle, annualDiscount } });

    expect(accepted(billing('ambos', 20))).toBe(true);
    expect(accepted(billing('ambos', LIMITS.annualDiscount))).toBe(true);
    expect(accepted(billing('ambos', LIMITS.annualDiscount + 1))).toBe(false);
    expect(accepted(billing('ambos', -1))).toBe(false);
    expect(accepted(billing('ambos', 2.5))).toBe(false);
    expect(accepted(billing('mensal', 10))).toBe(false);
    expect(accepted(billing('anual', 10))).toBe(false);
    expect(accepted(billing('anual', 0))).toBe(true);
    expect(accepted(billing('trimestral', 0))).toBe(false);
  });

  it('points only to an existing pricing section', () => {
    expect(accepted(plans({ sectionId: 'missing0001' }))).toBe(false);
    expect(accepted(plans({ sectionId: 'hero000001' }))).toBe(false);
    expect(accepted(plans({ sectionId: 'Not a valid id' }))).toBe(false);
    const withoutPricing = base.sections.filter((section) => section.id !== 'pricing0001');
    const noSection = { ...base, sections: withoutPricing, apps: plans() };

    expect(siteSchema.safeParse(noSection).success).toBe(false);
  });

  it('mirrors the section link in the cheap rules check', () => {
    const linked = siteSchema.parse(withApps(plans()));
    const orphan = {
      ...linked,
      sections: linked.sections.filter((section) => section.id !== 'pricing0001'),
    };

    expect(siteRulesHold(linked)).toBe(true);
    expect(siteRulesHold(orphan)).toBe(false);
  });
});

describe('plans app prices', () => {
  it('computes the yearly amount in minor units, rounded', () => {
    expect(yearlyAmountMinor(2900, 0)).toBe(34800);
    expect(yearlyAmountMinor(2900, 20)).toBe(27840);
    expect(yearlyAmountMinor(999, 15)).toBe(10190);
    expect(yearlyAmountMinor(0, 30)).toBe(0);
    expect(yearlyAmountMinor(LIMITS.priceMinor, LIMITS.annualDiscount)).toBe(
      (LIMITS.priceMinor * 12) / 2,
    );
  });

  it('accepts only monthly plans with an amount', () => {
    const amount = { type: 'amount', amount_minor: 100, currency: 'BRL' };

    expect(planFitsApp({ price: amount, period: 'month' })).toBe(true);
    expect(planFitsApp({ price: amount, period: 'year' })).toBe(false);
    expect(planFitsApp({ price: amount, period: 'once' })).toBe(false);
    expect(planFitsApp({ price: { type: 'on_request' }, period: 'month' })).toBe(false);
  });
});
