import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import {
  consumeCredits,
  countActiveUsers,
  hasDailyQuota,
  readCreditUsage,
  saveDailyQuota,
  type Context,
} from '../src/index.ts';
import { ana, bia, DB, exec, useDatabase } from './setup.ts';

useDatabase();

const DAY = '2026-01-01';
const NEXT = '2026-01-02';
const FALLBACK = 10;

const spend = (
  context: Context,
  requestId: string,
  overrides: Partial<Parameters<typeof consumeCredits>[1]> = {},
) =>
  consumeCredits(context, {
    day: DAY,
    requestId,
    action: 'adjust',
    credits: 1,
    fallbackQuota: FALLBACK,
    ...overrides,
  });

const request = (index: number) => `request-${String(index).padStart(3, '0')}`;

const usage = (context: Context, day = DAY) =>
  readCreditUsage(context, { day, fallbackQuota: FALLBACK });

const ledgerCredits = async (userId: string, day = DAY) =>
  (
    await DB.prepare(
      'select coalesce(sum(credits), 0) as total from ai_ledger where user_id = ? and day = ?',
    )
      .bind(userId, day)
      .first<{ total: number }>()
  )?.total;

const ledgerRows = async () =>
  (await DB.prepare('select count(*) as total from ai_ledger').first<{ total: number }>())?.total;

const saveQuota = (day: string, quotaPerUser: number, activeUsers = 0) =>
  saveDailyQuota(DB, { day, poolCredits: 1000, activeUsers, quotaPerUser, computedAt: 1 });

describe('spending credits', () => {
  it('starts at zero of the fallback quota', async () => {
    expect(await usage(ana())).toEqual({ used: 0, quota: FALLBACK });
  });

  it('adds the weight and reports the new usage', async () => {
    const first = await spend(ana(), request(1), { action: 'create_page', credits: 10 });

    expect(first).toEqual({ applied: true, used: 10, quota: FALLBACK });
    expect(await usage(ana())).toEqual({ used: 10, quota: FALLBACK });
  });

  it('allows the quota to be reached exactly and refuses one credit over', async () => {
    await spend(ana(), request(1), { credits: 9 });

    await expect(spend(ana(), request(2))).resolves.toMatchObject({ used: 10, applied: true });
    await expect(spend(ana(), request(3))).rejects.toMatchObject({ code: 'AI_QUOTA_REACHED' });
    expect(await usage(ana())).toEqual({ used: 10, quota: FALLBACK });
    expect(await ledgerRows()).toBe(2);
  });

  it('refuses a weight larger than what is left without spending anything', async () => {
    await spend(ana(), request(1), { credits: 5 });

    await expect(spend(ana(), request(2), { credits: 6 })).rejects.toMatchObject({
      code: 'AI_QUOTA_REACHED',
    });
    expect(await usage(ana())).toEqual({ used: 5, quota: FALLBACK });
  });

  it('starts every day at zero', async () => {
    await spend(ana(), request(1), { credits: 10 });

    await expect(spend(ana(), request(2), { day: NEXT })).resolves.toMatchObject({ used: 1 });
    expect(await usage(ana())).toEqual({ used: 10, quota: FALLBACK });
  });

  it('applies a repeated request once and reports the same usage', async () => {
    await spend(ana(), request(1), { credits: 4 });

    const again = await spend(ana(), request(1), { credits: 4 });

    expect(again).toEqual({ applied: false, used: 4, quota: FALLBACK });
    expect(await ledgerRows()).toBe(1);
  });

  it('answers a repeat even when the quota is reached since', async () => {
    await spend(ana(), request(1), { credits: 5 });
    await spend(ana(), request(2), { credits: 5 });

    await expect(spend(ana(), request(1), { credits: 5 })).resolves.toMatchObject({
      applied: false,
      used: 10,
    });
  });

  it('answers a repeat that arrives after the day changed with the day it was spent', async () => {
    await spend(ana(), request(1), { credits: 3 });

    await expect(spend(ana(), request(1), { credits: 3, day: NEXT })).resolves.toEqual({
      applied: false,
      used: 3,
      quota: FALLBACK,
    });
    expect(await usage(ana(), NEXT)).toEqual({ used: 0, quota: FALLBACK });
  });

  it('rejects the same request id for another action or weight', async () => {
    await spend(ana(), request(1), { action: 'create_page', credits: 10 });

    await expect(spend(ana(), request(1), { action: 'adjust', credits: 10 })).rejects.toMatchObject(
      { code: 'CONFLICT' },
    );
    await expect(
      spend(ana(), request(1), { action: 'create_page', credits: 5 }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    expect(await usage(ana())).toEqual({ used: 10, quota: FALLBACK });
  });

  it('never goes over the quota when calls arrive together', async () => {
    const results = await Promise.allSettled(
      Array.from({ length: 25 }, (_, index) => spend(ana(), request(index))),
    );

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(FALLBACK);
    for (const result of results) {
      if (result.status === 'rejected') {
        expect(result.reason).toMatchObject({ code: 'AI_QUOTA_REACHED' });
      }
    }
    expect(await usage(ana())).toEqual({ used: FALLBACK, quota: FALLBACK });
    expect(await ledgerCredits('ana')).toBe(FALLBACK);
  });

  it('applies once when the same request arrives together', async () => {
    const results = await Promise.all(
      Array.from({ length: 6 }, () => spend(ana(), request(1), { credits: 3 })),
    );

    expect(results.filter((result) => result.applied)).toHaveLength(1);
    expect(await usage(ana())).toEqual({ used: 3, quota: FALLBACK });
  });
});

describe('the meter and the ledger', () => {
  it('shows exactly what the ledger adds up to', async () => {
    await spend(ana(), request(1), { action: 'create_page', credits: 10 });
    await saveQuota(DAY, 30);
    await spend(ana(), request(2));
    await spend(ana(), request(3), { credits: 7 });
    await spend(ana(), request(2));

    expect((await usage(ana())).used).toBe(await ledgerCredits('ana'));
    expect(await usage(ana())).toEqual({ used: 18, quota: 30 });
  });
});

describe('each person has their own usage', () => {
  it('does not show or spend the usage of another user', async () => {
    await spend(ana(), request(1), { credits: 10 });

    expect(await usage(bia())).toEqual({ used: 0, quota: FALLBACK });
    await expect(spend(bia(), request(2))).resolves.toMatchObject({ applied: true, used: 1 });
    expect(await ledgerCredits('ana')).toBe(10);
    expect(await ledgerCredits('bia')).toBe(1);
  });

  it('treats the same request id of two users as two requests', async () => {
    await spend(ana(), request(1), { credits: 4 });

    await expect(spend(bia(), request(1), { credits: 2 })).resolves.toMatchObject({
      applied: true,
      used: 2,
    });
    expect(await usage(ana())).toEqual({ used: 4, quota: FALLBACK });
  });

  it('does not let one user take the quota of another', async () => {
    await Promise.all([
      ...Array.from({ length: 12 }, (_, index) => spend(ana(), request(index)).catch(() => null)),
      ...Array.from({ length: 12 }, (_, index) => spend(bia(), request(index)).catch(() => null)),
    ]);

    expect(await usage(ana())).toEqual({ used: FALLBACK, quota: FALLBACK });
    expect(await usage(bia())).toEqual({ used: FALLBACK, quota: FALLBACK });
  });

  it('removes the usage and the ledger with the account', async () => {
    await spend(ana(), request(1));
    await exec('delete from user where id = ?', 'ana');

    expect(await ledgerRows()).toBe(0);
    expect((await usage(ana())).used).toBe(0);
  });
});

describe('the daily quota', () => {
  it('replaces the fallback once the day is computed', async () => {
    await saveQuota(DAY, 30);
    await spend(ana(), request(1), { credits: 30 });

    expect(await usage(ana())).toEqual({ used: 30, quota: 30 });
    await expect(spend(ana(), request(2))).rejects.toMatchObject({ code: 'AI_QUOTA_REACHED' });
  });

  it('keeps what was spent under the fallback when the day is computed later', async () => {
    await spend(ana(), request(1), { credits: 10 });
    await saveQuota(DAY, 25);

    await expect(spend(ana(), request(2), { credits: 15 })).resolves.toMatchObject({
      used: 25,
      quota: 25,
    });
  });

  it('is saved once per day, keeping the first calculation', async () => {
    expect(await saveQuota(DAY, 30, 4)).toBe(true);
    expect(await saveQuota(DAY, 99, 9)).toBe(false);

    const row = await DB.prepare('select * from ai_quota_config where day = ?')
      .bind(DAY)
      .first<{ quota_per_user: number; active_users: number }>();
    expect(row).toMatchObject({ quota_per_user: 30, active_users: 4 });
    expect(await saveQuota(NEXT, 12)).toBe(true);
  });

  it('tells whether the day is already worked out', async () => {
    expect(await hasDailyQuota(DB, DAY)).toBe(false);
    await saveQuota(DAY, 30);

    expect(await hasDailyQuota(DB, DAY)).toBe(true);
    expect(await hasDailyQuota(DB, NEXT)).toBe(false);
  });

  it('applies once when two runs save the same day together', async () => {
    const saved = await Promise.all([saveQuota(DAY, 30), saveQuota(DAY, 30), saveQuota(DAY, 30)]);

    expect(saved.filter(Boolean)).toHaveLength(1);
  });

  it('counts the users who spent credits on a day, and only them', async () => {
    expect(await countActiveUsers(DB, DAY)).toBe(0);
    await spend(ana(), request(1));
    await spend(ana(), request(2));
    await spend(bia(), request(1), { day: NEXT });
    await exec('insert into ai_usage (user_id, day, credits_used) values (?, ?, 0)', 'bia', DAY);

    expect(await countActiveUsers(DB, DAY)).toBe(1);
    expect(await countActiveUsers(DB, NEXT)).toBe(1);
    expect(await countActiveUsers(DB, '2025-12-31')).toBe(0);
  });
});

describe('what is refused', () => {
  const valid = {
    day: DAY,
    requestId: request(1),
    action: 'adjust',
    credits: 1,
    fallbackQuota: 10,
  };

  it.each([
    ['a day that is not a date', { day: '2026-02-30' }],
    ['a day in another format', { day: '01/01/2026' }],
    ['a short request id', { requestId: 'short' }],
    ['a long request id', { requestId: 'a'.repeat(65) }],
    ['a request id with a space', { requestId: 'request 001' }],
    ['an action with capitals', { action: 'Adjust' }],
    ['an empty action', { action: '' }],
    ['zero credits', { credits: 0 }],
    ['negative credits', { credits: -1 }],
    ['fractional credits', { credits: 1.5 }],
    ['credits over the bound', { credits: 101 }],
    ['a zero fallback quota', { fallbackQuota: 0 }],
    ['an unknown field', { userId: 'bia' }],
  ])('%s', async (_name, change) => {
    await expect(consumeCredits(ana(), { ...valid, ...change })).rejects.toThrow();
    expect(await ledgerRows()).toBe(0);
  });

  it.each([
    ['a quota of zero', { quotaPerUser: 0 }],
    ['a quota over the bound', { quotaPerUser: 1001 }],
    ['a negative pool', { poolCredits: -1 }],
    ['negative active users', { activeUsers: -1 }],
    ['a bad day', { day: 'today' }],
  ])('a daily quota with %s', async (_name, change) => {
    await expect(
      saveDailyQuota(DB, {
        day: DAY,
        poolCredits: 1000,
        activeUsers: 0,
        quotaPerUser: 10,
        computedAt: 1,
        ...change,
      }),
    ).rejects.toThrow();
  });

  it.each(['2026-13-01', '2026-02-30', '2026-00-10'])(
    'reports the impossible day %s as a validation issue',
    async (day) => {
      await expect(consumeCredits(ana(), { ...valid, day })).rejects.toBeInstanceOf(ZodError);
      await expect(readCreditUsage(ana(), { day, fallbackQuota: 10 })).rejects.toBeInstanceOf(
        ZodError,
      );
      await expect(hasDailyQuota(DB, day)).rejects.toBeInstanceOf(ZodError);
    },
  );

  it('is stopped by the database even when the code is skipped', async () => {
    await expect(
      exec('insert into ai_usage (user_id, day, credits_used) values (?, ?, ?)', 'ana', DAY, -1),
    ).rejects.toThrow();
    await expect(
      exec('insert into ai_usage (user_id, day, credits_used) values (?, ?, ?)', 'nobody', DAY, 1),
    ).rejects.toThrow();
    await expect(
      exec(
        'insert into ai_ledger (user_id, day, request_id, action, credits, created_at) values (?, ?, ?, ?, ?, 0)',
        'ana',
        DAY,
        request(1),
        'adjust',
        0,
      ),
    ).rejects.toThrow();
    const ledger = (day: string, action: string) =>
      exec(
        'insert into ai_ledger (user_id, day, request_id, action, credits, created_at) values (?, ?, ?, ?, 1, 0)',
        'ana',
        day,
        request(9),
        action,
      );
    await expect(ledger(DAY, 'translate')).rejects.toThrow();
    await expect(ledger('2026-1-1', 'adjust')).rejects.toThrow();
    await expect(ledger(DAY, 'adjust')).resolves.toBeDefined();
  });
});
