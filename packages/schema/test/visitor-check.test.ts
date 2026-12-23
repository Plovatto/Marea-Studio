import { describe, expect, it } from 'vitest';
import {
  checkCommandSchema,
  checkFramePath,
  checkFrameQuerySchema,
  checkFrameUrl,
  checkMessageSchema,
  siteNeedsVisitorCheck,
  type Apps,
  type PlansConfig,
} from '../src/index.ts';

const SITE = '01890000-0000-7000-8000-000000000001';

describe('visitor check messages', () => {
  it.each([
    { type: 'marea.check', token: 't'.repeat(2048), siteId: SITE },
    { type: 'marea.check.reset' },
    { type: 'marea.check.error', code: 'script' },
    { type: 'marea.check.error', code: 'failed' },
    { type: 'marea.check.error', code: 'timeout' },
  ])('accepts %j', (message) => {
    expect(checkMessageSchema.safeParse(message).success).toBe(true);
  });

  it.each([
    null,
    'marea.check',
    {},
    { type: 'marea.check', token: '', siteId: SITE },
    { type: 'marea.check', token: 't'.repeat(2049), siteId: SITE },
    { type: 'marea.check', token: 't', siteId: 'a b' },
    { type: 'marea.check', token: 't', siteId: SITE, extra: 1 },
    { type: 'marea.check', token: 1, siteId: SITE },
    { type: 'marea.check.reset', extra: 1 },
    { type: 'marea.check.error', code: '110200' },
    { type: 'other' },
  ])('rejects %j', (message) => {
    expect(checkMessageSchema.safeParse(message).success).toBe(false);
  });

  it('accepts only the refresh command from the page', () => {
    expect(checkCommandSchema.safeParse({ type: 'marea.check.refresh' }).success).toBe(true);
    expect(checkCommandSchema.safeParse({ type: 'marea.check.reset' }).success).toBe(false);
    expect(checkCommandSchema.safeParse({ type: 'marea.check.refresh', x: 1 }).success).toBe(false);
  });
});

describe('visitor check frame address', () => {
  it('builds the path and the url with the origin of the page', () => {
    expect(checkFramePath(SITE)).toBe(`/verificar/${SITE}`);
    const url = checkFrameUrl(`https://studio.test${checkFramePath(SITE)}`, {
      origin: 'https://loja.plovatto.dev',
      lang: 'pt-BR',
      theme: 'dark',
    });
    expect(url).toBe(
      `https://studio.test/verificar/${SITE}?origin=https%3A%2F%2Floja.plovatto.dev&lang=pt-BR&theme=dark`,
    );
  });

  it('falls back to English and the automatic theme for unknown values', () => {
    expect(
      checkFrameQuerySchema.parse({ origin: 'https://a.test', lang: 'xx', theme: 'blue' }),
    ).toEqual({ origin: 'https://a.test', lang: 'en', theme: 'auto' });
  });

  it('requires an origin of bounded length', () => {
    expect(checkFrameQuerySchema.safeParse({}).success).toBe(false);
    expect(checkFrameQuerySchema.safeParse({ origin: 'a'.repeat(301) }).success).toBe(false);
  });
});

describe('sites that need the visitor check', () => {
  const config: PlansConfig = {
    sectionId: 'plans0001',
    billing: { cycle: 'mensal', annualDiscount: 0 },
    trial: { on: false },
    rules: { reminder: true, selfCancel: true, planChange: true },
  };
  const withPlans = (enabled: boolean): Apps => ({ plans: { enabled, config } });

  it('is false without the plans app and when it is off', () => {
    expect(siteNeedsVisitorCheck({})).toBe(false);
    expect(siteNeedsVisitorCheck(withPlans(false))).toBe(false);
  });

  it('is true when the plans app is on', () => {
    expect(siteNeedsVisitorCheck(withPlans(true))).toBe(true);
  });
});
