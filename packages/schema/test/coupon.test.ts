import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import {
  COUPON_PERCENTS,
  COUPON_TRIGGERS,
  isCouponCode,
  isSiteWideApp,
  normalizeCouponCode,
  readCouponOffer,
  siteSchema,
  couponConfigSchema,
} from '../src/index.ts';

const base = siteSchema.parse(example);

const config = (patch: Record<string, unknown> = {}) => ({
  percent: 10,
  code: 'WELCOME10',
  trigger: 'delay',
  ...patch,
});

const withCoupon = (patch: Record<string, unknown> = {}, enabled = true) => ({
  ...base,
  apps: { coupon: { enabled, config: config(patch) } },
});

const accepts = (patch: Record<string, unknown> = {}) =>
  siteSchema.safeParse(withCoupon(patch)).success;

describe('coupon app in the site', () => {
  it('is a site-wide app, not hosted by a section', () => {
    expect(isSiteWideApp('coupon')).toBe(true);
  });

  it('accepts it on, and off with the config kept', () => {
    expect(siteSchema.safeParse(withCoupon()).success).toBe(true);
    expect(siteSchema.safeParse(withCoupon({}, false)).success).toBe(true);
  });

  it('offers exactly 5, 10, 15 and 20 percent', () => {
    expect(COUPON_PERCENTS).toEqual([5, 10, 15, 20]);
    for (const percent of COUPON_PERCENTS) expect(accepts({ percent })).toBe(true);
    for (const percent of [0, 1, 7, 25, 100, -5, 10.5, '10', null]) {
      expect(accepts({ percent })).toBe(false);
    }
  });

  it('offers exactly three triggers', () => {
    expect(COUPON_TRIGGERS).toEqual(['delay', 'exit', 'scroll']);
    for (const trigger of COUPON_TRIGGERS) expect(accepts({ trigger })).toBe(true);
    for (const trigger of ['click', 'DELAY', '', 5, null]) expect(accepts({ trigger })).toBe(false);
  });

  it('refuses unknown fields and missing fields', () => {
    expect(accepts({ extra: true })).toBe(false);
    const incomplete = { percent: 10, trigger: 'delay' };
    expect(
      siteSchema.safeParse({ ...base, apps: { coupon: { enabled: true, config: incomplete } } })
        .success,
    ).toBe(false);
  });
});

describe('coupon code', () => {
  it.each(['ABC', 'WELCOME10', 'BLACK-FRIDAY', 'A1B2C3', '10OFF', 'A'.repeat(20), 'A-B'])(
    'accepts %s',
    (code) => {
      expect(isCouponCode(code)).toBe(true);
      expect(accepts({ code })).toBe(true);
    },
  );

  it('accepts an empty code, which only means the coupon is not shown yet', () => {
    expect(isCouponCode('')).toBe(true);
    expect(accepts({ code: '' })).toBe(true);
  });

  it.each([
    'AB',
    'A'.repeat(21),
    'welcome',
    'Welcome10',
    ' WELCOME',
    'WELCOME ',
    'WEL COME',
    '-WELCOME',
    'WELCOME-',
    'WEL_COME',
    'WELCOMÉ',
    'WELCOME!',
    '<B>XYZ',
    'A\nB-C',
    'ＡＢＣＤ',
    'AB\u200bC',
  ])('rejects %j', (code) => {
    expect(isCouponCode(code)).toBe(false);
    expect(accepts({ code })).toBe(false);
  });

  it('is checked at both length boundaries', () => {
    expect(isCouponCode('A'.repeat(3))).toBe(true);
    expect(isCouponCode('A'.repeat(2))).toBe(false);
    expect(isCouponCode('A'.repeat(20))).toBe(true);
    expect(isCouponCode('A'.repeat(21))).toBe(false);
  });

  it('is normalized by trimming and upper-casing what the owner types', () => {
    expect(normalizeCouponCode('  welcome-10 ')).toBe('WELCOME-10');
    expect(isCouponCode(normalizeCouponCode('  welcome-10 '))).toBe(true);
  });
});

describe('coupon offer without Zod', () => {
  const offer = { percent: 10, code: 'WELCOME10', trigger: 'delay' };

  it.each([
    ['a full offer', offer],
    ['a trigger of each kind', { ...offer, trigger: 'exit' }],
    ['the biggest percent', { ...offer, percent: 20 }],
  ])('reads %s like the schema', (_name, value) => {
    expect(couponConfigSchema.safeParse(value).success).toBe(true);
    expect(readCouponOffer(value)).toEqual(value);
  });

  it.each([
    ['an empty code', { ...offer, code: '' }],
    ['a lowercase code', { ...offer, code: 'welcome' }],
    ['markup as a code', { ...offer, code: '<B>X</B>' }],
    ['an unknown trigger', { ...offer, trigger: 'click' }],
    ['an unknown percent', { ...offer, percent: 25 }],
    ['an extra field', { ...offer, extra: 'x' }],
    ['a missing field', { percent: 10, code: 'WELCOME10' }],
    ['a number', 1],
    ['nothing', null],
  ])('refuses %s', (_name, value) => {
    expect(readCouponOffer(value)).toBeUndefined();
  });
});
