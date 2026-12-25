import { describe, expect, it } from 'vitest';
import {
  assistCredits,
  assistDepthSchema,
  CREDIT_WEIGHTS,
  creditActionSchema,
  creditsFor,
  dailyQuota,
  nextQuotaReset,
  previousQuotaDay,
  QUOTA_MAXIMUM,
  QUOTA_MINIMUM,
  quotaDay,
} from '../src/index.ts';
import { ASSIST_DEPTHS, REDESIGN_CREDITS } from '../src/credits.ts';

describe('credit weights', () => {
  it('weighs a page creation at 10 and an adjustment at 1', () => {
    expect(creditsFor('create_page')).toBe(10);
    expect(creditsFor('adjust')).toBe(1);
  });

  it('is a closed list of positive whole weights', () => {
    expect(Object.keys(CREDIT_WEIGHTS).sort((a, b) => a.localeCompare(b))).toEqual([
      'adjust',
      'create_page',
    ]);
    for (const weight of Object.values(CREDIT_WEIGHTS)) {
      expect(Number.isInteger(weight) && weight > 0).toBe(true);
    }
  });

  it.each(['translate', '', 'CREATE_PAGE', 3, null])('rejects the action %j', (action) => {
    expect(creditActionSchema.safeParse(action).success).toBe(false);
  });

  it('lets a page creation fit in the guaranteed minimum', () => {
    expect(QUOTA_MINIMUM).toBeGreaterThanOrEqual(creditsFor('create_page'));
  });
});

describe('daily quota', () => {
  it('shares the pool minus the 20% reserve among the users of the day before', () => {
    expect(dailyQuota({ pool: 1000, activeUsers: 40 })).toBe(20);
    expect(dailyQuota({ pool: 1500, activeUsers: 40 })).toBe(30);
  });

  it('rounds down so the shares never pass the shared part', () => {
    expect(dailyQuota({ pool: 1000, activeUsers: 33 })).toBe(24);
  });

  it('never goes under the guaranteed minimum', () => {
    expect(dailyQuota({ pool: 1000, activeUsers: 1000 })).toBe(QUOTA_MINIMUM);
    expect(dailyQuota({ pool: 0, activeUsers: 5 })).toBe(QUOTA_MINIMUM);
  });

  it('stops at the maximum when few users shared the pool', () => {
    expect(dailyQuota({ pool: 2000, activeUsers: 1 })).toBe(QUOTA_MAXIMUM);
  });

  it('treats a day with no active users as one user', () => {
    expect(dailyQuota({ pool: 2000, activeUsers: 0 })).toBe(QUOTA_MAXIMUM);
    expect(dailyQuota({ pool: 100, activeUsers: 0 })).toBe(80);
  });

  it('is exactly the minimum at the edge and one above it past the edge', () => {
    expect(dailyQuota({ pool: 125, activeUsers: 10 })).toBe(QUOTA_MINIMUM);
    expect(dailyQuota({ pool: 138, activeUsers: 10 })).toBe(QUOTA_MINIMUM + 1);
  });

  it.each([
    { pool: -1, activeUsers: 1 },
    { pool: 1.5, activeUsers: 1 },
    { pool: 10, activeUsers: -1 },
    { pool: 10, activeUsers: 0.5 },
    { pool: Number.NaN, activeUsers: 1 },
    { pool: 10, activeUsers: 1, extra: 1 },
  ])('rejects %j', (input) => {
    expect(() => dailyQuota(input)).toThrow();
  });
});

describe('quota days', () => {
  it('names the Pacific calendar day, which changes at the quota reset', () => {
    const reset = nextQuotaReset(Date.parse('2026-12-20T12:00:00Z'));
    expect(quotaDay(reset - 1)).toBe('2026-12-20');
    expect(quotaDay(reset)).toBe('2026-12-21');
  });

  it('keeps the previous Pacific day for a UTC time already in the next day', () => {
    expect(quotaDay(Date.parse('2026-12-21T05:00:00Z'))).toBe('2026-12-20');
  });

  it('follows daylight saving time', () => {
    expect(quotaDay(Date.parse('2026-03-08T07:59:00Z'))).toBe('2026-03-07');
    expect(quotaDay(Date.parse('2026-03-08T08:00:00Z'))).toBe('2026-03-08');
    expect(quotaDay(Date.parse('2026-03-08T09:00:00Z'))).toBe('2026-03-08');
  });

  it('steps back one calendar day across month, year and leap boundaries', () => {
    expect(previousQuotaDay('2026-12-20')).toBe('2026-12-19');
    expect(previousQuotaDay('2026-03-01')).toBe('2026-02-28');
    expect(previousQuotaDay('2028-03-01')).toBe('2028-02-29');
    expect(previousQuotaDay('2027-01-01')).toBe('2026-12-31');
  });

  it.each(['2026-13-01', '2026-02-30', '2026-1-1', '', 'yesterday', '2026-12-20T00:00'])(
    'rejects the day %j',
    (day) => {
      expect(() => previousQuotaDay(day)).toThrow(RangeError);
    },
  );
});

describe('assistant depth', () => {
  it('is a closed list and weighs a redesign above a tweak', () => {
    expect(ASSIST_DEPTHS).toEqual(['tweak', 'redesign']);
    expect(assistDepthSchema.safeParse('everything').success).toBe(false);
    expect(assistCredits('tweak')).toBe(creditsFor('adjust'));
    expect(assistCredits('redesign')).toBe(REDESIGN_CREDITS);
    expect(assistCredits('redesign')).toBeGreaterThan(assistCredits('tweak'));
    expect(assistCredits('redesign')).toBeLessThan(creditsFor('create_page'));
  });
});
