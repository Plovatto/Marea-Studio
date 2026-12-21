import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import {
  completePageRun,
  consumeCredits,
  expireStaleRuns,
  failPageRun,
  readCreditUsage,
  readPageRun,
  savePageRun,
  startPageRun,
  type Context,
} from '../src/index.ts';
import { ana, bia, clock, create, DB, exec, site, START, useSite } from './setup.ts';

const page = useSite('loja');

const DAY = '2026-01-01';
const LEASE = 150_000;
const PAGE = 10;
const REFUND_LIMIT = 3;
const ONE = 'request-001';
const TWO = 'request-002';

const start = (
  context: Context,
  requestId: string,
  overrides: Partial<Parameters<typeof startPageRun>[1]> = {},
) =>
  startPageRun(context, {
    requestId,
    siteId: page.id,
    day: DAY,
    credits: PAGE,
    fallbackQuota: 30,
    liveSince: clock.now - LEASE,
    ...overrides,
  });

const fail = (context: Context, requestId: string, error = 'ai.answer_invalid') =>
  failPageRun(context, { requestId, error, refundLimit: REFUND_LIMIT });

const usage = (context: Context) => readCreditUsage(context, { day: DAY, fallbackQuota: 30 });

const ledgerSum = async (userId: string) =>
  (
    await DB.prepare(
      'select coalesce(sum(credits), 0) as total from ai_ledger where user_id = ? and day = ?',
    )
      .bind(userId, DAY)
      .first<{ total: number }>()
  )?.total;

const titled = { ...site, meta: { ...site.meta, title: 'Built by AI' } };

const save = (context: Context, requestId: string, rev = 1, siteId = page.id) =>
  savePageRun(context, { requestId, siteId, site: titled, rev });

const draftRow = (siteId: string) =>
  DB.prepare('select rev, json from site_drafts where site_id = ?')
    .bind(siteId)
    .first<{ rev: number; json: string }>();

const request = (index: number) => `request-${String(index).padStart(3, '0')}`;

describe('page runs', () => {
  it('starts a run and charges the creation weight once', async () => {
    expect(await start(ana(), ONE)).toEqual({ kind: 'started' });

    expect(await usage(ana())).toEqual({ used: PAGE, quota: 30 });
    expect(await ledgerSum('ana')).toBe(PAGE);
    expect(await readPageRun(ana(), ONE)).toMatchObject({
      siteId: page.id,
      status: 'running',
      error: null,
      refunded: 0,
      startedAt: START,
    });
  });

  it('answers a repeated request with the stored run and charges nothing more', async () => {
    await start(ana(), ONE);
    await save(ana(), ONE);

    const again = await start(ana(), ONE);

    expect(again).toMatchObject({ kind: 'repeat', run: { status: 'created' } });
    expect(await usage(ana())).toEqual({ used: PAGE, quota: 30 });
  });

  it('allows one live run per account and frees the slot after the lease', async () => {
    await start(ana(), ONE);

    expect(await start(ana(), TWO)).toEqual({ kind: 'busy' });
    expect(await usage(ana())).toEqual({ used: PAGE, quota: 30 });

    clock.now = START + LEASE;
    expect(await start(ana(), TWO, { liveSince: clock.now - LEASE })).toEqual({ kind: 'started' });
  });

  it('never lets parallel starts run more than one creation', async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, (_unused, index) => start(ana(), request(index))),
    );

    expect(results.filter((result) => result.kind === 'started')).toHaveLength(1);
    expect(await usage(ana())).toEqual({ used: PAGE, quota: 30 });
  });

  it('refuses over quota without a run or a charge', async () => {
    await consumeCredits(ana(), {
      day: DAY,
      requestId: 'adjust-0001',
      action: 'adjust',
      credits: 21,
      fallbackQuota: 30,
    });

    expect(await start(ana(), ONE)).toEqual({ kind: 'quota' });
    expect(await readPageRun(ana(), ONE)).toBeUndefined();
    expect(await usage(ana())).toEqual({ used: 21, quota: 30 });
  });

  it('starts exactly at the quota boundary', async () => {
    await consumeCredits(ana(), {
      day: DAY,
      requestId: 'adjust-0001',
      action: 'adjust',
      credits: 20,
      fallbackQuota: 30,
    });

    expect(await start(ana(), ONE)).toEqual({ kind: 'started' });
    expect(await usage(ana())).toEqual({ used: 30, quota: 30 });
  });

  it('charges nothing when the own key pays, even over quota', async () => {
    await consumeCredits(ana(), {
      day: DAY,
      requestId: 'adjust-0001',
      action: 'adjust',
      credits: 30,
      fallbackQuota: 30,
    });

    expect(await start(ana(), ONE, { credits: 0 })).toEqual({ kind: 'started' });
    expect(await usage(ana())).toEqual({ used: 30, quota: 30 });
    expect(await fail(ana(), ONE)).toEqual({ failed: true, refunded: false });
    expect(await usage(ana())).toEqual({ used: 30, quota: 30 });
  });

  it('refuses a request id already used for another action', async () => {
    await consumeCredits(ana(), {
      day: DAY,
      requestId: ONE,
      action: 'adjust',
      credits: 1,
      fallbackQuota: 30,
    });

    expect(await start(ana(), ONE)).toEqual({ kind: 'conflict' });
    expect(await usage(ana())).toEqual({ used: 1, quota: 30 });
  });

  it('answers missing for a site of another owner and stores nothing', async () => {
    expect(await start(bia(), ONE)).toEqual({ kind: 'missing' });
    expect(await readPageRun(bia(), ONE)).toBeUndefined();
    expect(await usage(bia())).toEqual({ used: 0, quota: 30 });
  });

  it('refunds a failed run once and keeps the ledger equal to the usage', async () => {
    await start(ana(), ONE);

    expect(await fail(ana(), ONE)).toEqual({ failed: true, refunded: true });
    expect(await fail(ana(), ONE)).toEqual({ failed: false, refunded: false });

    expect(await usage(ana())).toEqual({ used: 0, quota: 30 });
    expect(await ledgerSum('ana')).toBe(0);
    expect(await readPageRun(ana(), ONE)).toMatchObject({
      status: 'failed',
      error: 'ai.answer_invalid',
      refunded: 1,
    });
  });

  it('refunds at most three failures a day, then the failure costs', async () => {
    for (let index = 0; index < REFUND_LIMIT + 1; index += 1) {
      await start(ana(), request(index), { fallbackQuota: 100 });
      await fail(ana(), request(index));
    }

    const charged = await DB.prepare(
      'select request_id, refunded from ai_page_runs where user_id = ? order by id',
    )
      .bind('ana')
      .all<{ request_id: string; refunded: number }>();
    expect(charged.results.map((row) => row.refunded)).toEqual([1, 1, 1, 0]);
    expect(await ledgerSum('ana')).toBe(PAGE);
    expect((await readCreditUsage(ana(), { day: DAY, fallbackQuota: 100 })).used).toBe(PAGE);
  });

  it('saves the page and marks the run created in one step', async () => {
    await start(ana(), ONE);

    expect(await save(ana(), ONE)).toBe('saved');

    expect((await readPageRun(ana(), ONE))?.status).toBe('created');
    const row = await draftRow(page.id);
    expect(row?.rev).toBe(2);
    expect(row?.json).toContain('Built by AI');
    expect(await fail(ana(), ONE)).toEqual({ failed: false, refunded: false });
    expect(await usage(ana())).toEqual({ used: PAGE, quota: 30 });
  });

  it('never saves over a newer draft and keeps the run open to fail', async () => {
    await start(ana(), ONE);
    await exec('update site_drafts set rev = 2 where site_id = ?', page.id);

    expect(await save(ana(), ONE)).toBe('stale');

    expect((await readPageRun(ana(), ONE))?.status).toBe('running');
    expect(await draftRow(page.id)).not.toHaveProperty(
      'json',
      expect.stringContaining('Built by AI'),
    );
  });

  it('never saves the page of a run that already failed', async () => {
    await start(ana(), ONE);
    await fail(ana(), ONE);

    expect(await save(ana(), ONE)).toBe('finished');

    expect((await readPageRun(ana(), ONE))?.status).toBe('failed');
    expect((await draftRow(page.id))?.rev).toBe(1);
  });

  it('fails and refunds only the runs older than the lease', async () => {
    await start(ana(), ONE);
    clock.now = START + LEASE;
    await exec(
      "insert into ai_page_runs (user_id, request_id, site_id, day, status, charged, refunded, started_at) values ('ana', ?, ?, ?, 'running', 0, 0, ?)",
      TWO,
      page.id,
      DAY,
      clock.now,
    );

    const expired = await expireStaleRuns(ana(), {
      liveSince: clock.now - LEASE,
      refundLimit: REFUND_LIMIT,
    });

    expect(expired).toEqual([{ failed: true, refunded: true }]);
    expect(await readPageRun(ana(), ONE)).toMatchObject({ status: 'failed', refunded: 1 });
    expect((await readPageRun(ana(), TWO))?.status).toBe('running');
    expect(await usage(ana())).toEqual({ used: 0, quota: 30 });
    expect(await expireStaleRuns(bia(), { liveSince: clock.now, refundLimit: 3 })).toEqual([]);
  });

  it('keeps runs of each account apart', async () => {
    const other = (await create(bia(), 'outra')).id;
    await start(ana(), ONE);

    expect(await readPageRun(bia(), ONE)).toBeUndefined();
    expect(await fail(bia(), ONE)).toEqual({ failed: false, refunded: false });
    expect(await save(bia(), ONE)).toBe('finished');
    expect((await draftRow(page.id))?.rev).toBe(1);
    expect(await start(bia(), ONE, { siteId: other })).toEqual({ kind: 'started' });
    expect((await readPageRun(ana(), ONE))?.status).toBe('running');
  });

  it('refuses invalid input before touching the database', async () => {
    await expect(start(ana(), 'short')).rejects.toBeInstanceOf(ZodError);
    await expect(start(ana(), ONE, { siteId: 'not-a-site' })).rejects.toBeInstanceOf(ZodError);
    await expect(start(ana(), ONE, { credits: 101 })).rejects.toBeInstanceOf(ZodError);
    await expect(start(ana(), ONE, { day: '2026-13-01' })).rejects.toBeInstanceOf(ZodError);
    await expect(fail(ana(), ONE, 'Not a code')).rejects.toBeInstanceOf(ZodError);
    expect(await readPageRun(ana(), ONE)).toBeUndefined();
  });

  it('enforces the closed states in the database', async () => {
    await start(ana(), ONE);

    await expect(
      exec("update ai_page_runs set status = 'lost' where request_id = ?", ONE),
    ).rejects.toThrow();
    await expect(
      exec("update ai_page_runs set status = 'failed' where request_id = ?", ONE),
    ).rejects.toThrow();
    await expect(
      exec('update ai_page_runs set refunded = 2 where request_id = ?', ONE),
    ).rejects.toThrow();
  });
});

describe('assistant runs', () => {
  const RESULT = '{"calls":[]}';
  const assistantStart = (context: Context, requestId: string) =>
    start(context, requestId, { action: 'adjust', credits: 1 });

  it('charges the adjustment weight and stores the result for a repeat', async () => {
    const context = ana();

    expect(await assistantStart(context, ONE)).toEqual({ kind: 'started' });
    expect(await completePageRun(context, { requestId: ONE, result: RESULT })).toBe(true);

    expect(await readPageRun(context, ONE)).toMatchObject({
      action: 'adjust',
      status: 'created',
      result: RESULT,
    });
    expect((await usage(context)).used).toBe(1);
    expect(await ledgerSum(context.userId)).toBe(1);
    expect((await assistantStart(context, ONE)).kind).toBe('repeat');
    expect((await usage(context)).used).toBe(1);
  });

  it('keeps only the latest stored answer of each account', async () => {
    for (const requestId of [ONE, TWO]) {
      await assistantStart(ana(), requestId);
      await completePageRun(ana(), { requestId, result: RESULT });
    }

    expect(await readPageRun(ana(), ONE)).toMatchObject({ status: 'created', result: null });
    expect(await readPageRun(ana(), TWO)).toMatchObject({ result: RESULT });
  });

  it('completes only a running run of the caller', async () => {
    await assistantStart(ana(), ONE);

    expect(await completePageRun(bia(), { requestId: ONE, result: RESULT })).toBe(false);
    await fail(ana(), ONE);
    expect(await completePageRun(ana(), { requestId: ONE, result: RESULT })).toBe(false);
    expect(await readPageRun(ana(), ONE)).toMatchObject({ status: 'failed', result: null });
  });

  it('shares the one-run-at-a-time rule with page creation', async () => {
    await start(ana(), ONE);

    expect((await assistantStart(ana(), TWO)).kind).toBe('busy');
  });

  it('refuses an unknown action and an oversized result in the database', async () => {
    await assistantStart(ana(), ONE);

    await expect(exec("update ai_page_runs set action = 'translate'")).rejects.toThrow();
    await expect(
      exec(`update ai_page_runs set result = '${'a'.repeat(32_769)}'`),
    ).rejects.toThrow();
  });
});
