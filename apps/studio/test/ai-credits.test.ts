import { DEFAULT_POOL_CREDITS, QUOTA_MAXIMUM, QUOTA_MINIMUM } from '@marea/ai';
import {
  createExecutionContext,
  createScheduledController,
  waitOnExecutionContext,
} from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { describe, expect, it, vi } from 'vitest';
import { creditUsage, refreshDailyQuota, spendCredits } from '../app/ai/credits.server.ts';
import { contextFor } from '../app/sites/context.server.ts';
import { loadEditor } from '../app/sites/draft.server.ts';
import worker from '../workers/app.ts';
import { createOwnedSite as owner, DB, get, withApp } from './setup.ts';

withApp();

const NOON = Date.parse('2026-12-20T20:00:00Z');
const TODAY = '2026-12-20';
const YESTERDAY = '2026-12-19';

const at = (now: number) => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(now);
};

const runCron = async () => {
  const context = createExecutionContext();
  worker.scheduled(createScheduledController(), env, context);
  await waitOnExecutionContext(context);
};

const quotaRows = async () =>
  (
    await DB.prepare('select * from ai_quota_config').all<{
      day: string;
      pool_credits: number;
      active_users: number;
      quota_per_user: number;
      computed_at: number;
    }>()
  ).results;

const seedUsers = async (total: number, day: string, credits = 1) => {
  const ids = Array.from({ length: total }, (_, index) => `user-${String(index)}`);
  await DB.batch([
    ...ids.map((id) =>
      DB.prepare(
        'insert into user (id, name, email, created_at, updated_at) values (?, ?, ?, 0, 0)',
      ).bind(id, id, `${id}@example.test`),
    ),
    ...ids.map((id) =>
      DB.prepare('insert into ai_usage (user_id, day, credits_used) values (?, ?, ?)').bind(
        id,
        day,
        credits,
      ),
    ),
  ]);
};

const userIdOf = async (email: string) =>
  (await DB.prepare('select id from user where email = ?').bind(email).first<{ id: string }>())
    ?.id ?? '';

const ledgerTotal = async (userId: string) =>
  (
    await DB.prepare('select coalesce(sum(credits), 0) as total from ai_ledger where user_id = ?')
      .bind(userId)
      .first<{ total: number }>()
  )?.total;

describe('the daily quota run', () => {
  it('shares the pool minus the reserve among the users of the day before', async () => {
    at(NOON);
    await seedUsers(40, YESTERDAY);

    await runCron();

    expect(await quotaRows()).toEqual([
      {
        day: TODAY,
        pool_credits: DEFAULT_POOL_CREDITS,
        active_users: 40,
        quota_per_user: 40,
        computed_at: NOON,
      },
    ]);
  });

  it('applies once when the hourly run repeats during the day', async () => {
    at(NOON);
    await seedUsers(40, YESTERDAY);
    await runCron();
    await DB.prepare('update ai_usage set credits_used = 0').run();
    at(NOON + 3_600_000);

    await runCron();
    await runCron();

    const rows = await quotaRows();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ active_users: 40, quota_per_user: 40, computed_at: NOON });
  });

  it('applies once when two runs start together', async () => {
    at(NOON);
    await seedUsers(40, YESTERDAY);

    const saved = await Promise.all([refreshDailyQuota(NOON), refreshDailyQuota(NOON)]);

    expect(saved.filter(Boolean)).toHaveLength(1);
    expect(await quotaRows()).toHaveLength(1);
  });

  it('gives one quota per Pacific day, following the reset', async () => {
    at(NOON);
    await runCron();
    at(NOON + 24 * 3_600_000);

    await runCron();

    expect((await quotaRows()).map((row) => row.day)).toEqual([TODAY, '2026-12-21']);
  });

  it('gives the maximum when nobody used the AI the day before', async () => {
    at(NOON);

    await runCron();

    expect(await quotaRows()).toMatchObject([{ active_users: 0, quota_per_user: QUOTA_MAXIMUM }]);
  });

  it('keeps the guaranteed minimum when there are too many users', async () => {
    at(NOON);
    await seedUsers(400, YESTERDAY);

    await runCron();

    expect(await quotaRows()).toMatchObject([{ active_users: 400, quota_per_user: QUOTA_MINIMUM }]);
  });

  it('counts only users who spent credits the day before, not today and not zero', async () => {
    at(NOON);
    await seedUsers(40, YESTERDAY);
    await DB.prepare('update ai_usage set credits_used = 0 where user_id in (?, ?)')
      .bind('user-0', 'user-1')
      .run();
    await DB.prepare('update ai_usage set day = ? where user_id = ?').bind(TODAY, 'user-2').run();

    await runCron();

    expect(await quotaRows()).toMatchObject([{ active_users: 37 }]);
  });
});

describe('spending credits', () => {
  it('weighs a page creation at 10 and an adjustment at 1, up to the quota', async () => {
    at(NOON);
    await owner();
    const userId = await userIdOf('ana@example.com');
    await seedUsers(400, YESTERDAY);

    expect(
      await spendCredits(userId, { requestId: 'request-001', action: 'create_page' }, NOON),
    ).toEqual({ ok: true, applied: true, used: 10, quota: QUOTA_MINIMUM });
    await expect(
      spendCredits(userId, { requestId: 'request-002', action: 'adjust' }, NOON),
    ).resolves.toMatchObject({ ok: false, error: 'ai.quota_reached' });
    expect(await ledgerTotal(userId)).toBe(10);
  });

  it('works out the day on demand when nothing has run since the Pacific midnight', async () => {
    at(NOON);
    await owner();
    const userId = await userIdOf('ana@example.com');
    expect(await quotaRows()).toEqual([]);

    const result = await spendCredits(
      userId,
      { requestId: 'request-001', action: 'create_page' },
      NOON,
    );

    expect(result).toEqual({ ok: true, applied: true, used: 10, quota: QUOTA_MAXIMUM });
    expect(await quotaRows()).toMatchObject([{ day: TODAY, computed_at: NOON }]);
    await runCron();
    expect(await quotaRows()).toHaveLength(1);
  });

  it('uses the quota of the day once it is computed, and answers a repeat once', async () => {
    at(NOON);
    await owner();
    const userId = await userIdOf('ana@example.com');
    await runCron();
    const input = { requestId: 'request-001', action: 'create_page' };

    const first = await spendCredits(userId, input, NOON);
    const repeated = await spendCredits(userId, input, NOON);

    expect(first).toEqual({ ok: true, applied: true, used: 10, quota: QUOTA_MAXIMUM });
    expect(repeated).toEqual({ ok: true, applied: false, used: 10, quota: QUOTA_MAXIMUM });
    expect(await ledgerTotal(userId)).toBe(10);
  });

  it.each([
    ['an unknown action', { requestId: 'request-001', action: 'translate' }],
    ['a short request id', { requestId: 'short', action: 'adjust' }],
    ['a missing action', { requestId: 'request-001' }],
    ['an extra field', { requestId: 'request-001', action: 'adjust', credits: 0 }],
    ['nothing', undefined],
  ])('refuses %s without spending', async (_name, input) => {
    await owner();
    const userId = await userIdOf('ana@example.com');

    expect(await spendCredits(userId, input, NOON)).toEqual({
      ok: false,
      error: 'request.invalid',
    });
    expect(await ledgerTotal(userId)).toBe(0);
  });

  it('refuses a request id reused for another action', async () => {
    at(NOON);
    await owner();
    const userId = await userIdOf('ana@example.com');
    await spendCredits(userId, { requestId: 'request-001', action: 'adjust' }, NOON);

    expect(
      await spendCredits(userId, { requestId: 'request-001', action: 'create_page' }, NOON),
    ).toEqual({ ok: false, error: 'ai.request_conflict' });
    expect(await ledgerTotal(userId)).toBe(1);
  });
});

describe('the meter in the editor', () => {
  it('shows what the ledger adds up to', async () => {
    at(NOON);
    const { id } = await owner();
    const userId = await userIdOf('ana@example.com');
    await runCron();
    await spendCredits(userId, { requestId: 'request-001', action: 'create_page' }, NOON);
    await spendCredits(userId, { requestId: 'request-002', action: 'adjust' }, NOON);
    await spendCredits(userId, { requestId: 'request-002', action: 'adjust' }, NOON);

    const loaded = await loadEditor(userId, id);

    expect(loaded.aiUsage).toEqual({ used: await ledgerTotal(userId), quota: QUOTA_MAXIMUM });
    expect(loaded.aiUsage.used).toBe(11);
    expect(await creditUsage(contextFor(userId), NOON)).toEqual(loaded.aiUsage);
  });

  it('works out the day on demand when the page opens before the first run of the day', async () => {
    at(NOON);
    const { id } = await owner();

    const loaded = await loadEditor(await userIdOf('ana@example.com'), id);

    expect(loaded.aiUsage).toEqual({ used: 0, quota: QUOTA_MAXIMUM });
    expect(await quotaRows()).toHaveLength(1);
  });

  it('is not shown to another user: their site page is not found', async () => {
    at(NOON);
    const { id } = await owner();
    const other = await owner('bia@example.com', 'cafe');
    const bia = await userIdOf('bia@example.com');
    await spendCredits(
      await userIdOf('ana@example.com'),
      { requestId: 'request-001', action: 'adjust' },
      NOON,
    );

    await expect(loadEditor(bia, id)).rejects.toMatchObject({ status: 404 });
    expect((await get(`/editar/${id}`, other.cookie)).status).toBe(404);
    expect((await loadEditor(bia, other.id)).aiUsage).toEqual({ used: 0, quota: QUOTA_MAXIMUM });
  });
});
