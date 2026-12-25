import type { Site } from '@marea/schema';
import { and, eq, gt, lte, notLike, sql } from 'drizzle-orm';
import { z } from 'zod';
import { batch, ownedSite, type Context } from '../context.ts';
import { siteIdSchema } from '../ids.ts';
import { draftJson, revSchema } from './drafts.ts';
import { aiLedger, aiPageRuns, sites } from '../schema/index.ts';
import { AI_RUN_ACTIONS } from '../schema/ai-page-runs.ts';
import {
  chargeStatements,
  dayKey,
  quotaOf,
  quotaValue,
  requestIdSchema,
  usedOf,
} from './ai-credits.ts';

export const PANEL_RUN_PREFIX = 'panel-';

const RESULT_MAX_CHARS = 32_768;

const PANEL_PATTERN = `${PANEL_RUN_PREFIX}%`;

const startSchema = z.strictObject({
  requestId: requestIdSchema,
  siteId: siteIdSchema,
  day: dayKey,
  credits: z.int().min(0).max(100),
  fallbackQuota: quotaValue,
  liveSince: z.int().min(0),
  action: z.enum(AI_RUN_ACTIONS).default('create_page'),
  exclusive: z.boolean().default(true),
});

const completeSchema = z.strictObject({
  requestId: requestIdSchema,
  result: z.string().min(2).max(RESULT_MAX_CHARS),
  keepOthers: z.boolean().default(false),
});

const failSchema = z.strictObject({
  requestId: requestIdSchema,
  error: z.string().regex(/^[a-z_]+\.[a-z_]+$/),
  refundLimit: z.int().min(0).max(100),
});

export type PageRunStart =
  | { kind: 'started' }
  | { kind: 'repeat'; run: PageRun }
  | { kind: 'busy' | 'quota' | 'conflict' | 'missing' };

export type PageRun = NonNullable<Awaited<ReturnType<typeof readPageRun>>>;

export function readPageRun(context: Context, requestId: string) {
  return context.db
    .select({
      siteId: aiPageRuns.siteId,
      status: aiPageRuns.status,
      error: aiPageRuns.error,
      refunded: aiPageRuns.refunded,
      startedAt: aiPageRuns.startedAt,
      action: aiPageRuns.action,
      result: aiPageRuns.result,
    })
    .from(aiPageRuns)
    .where(
      and(
        eq(aiPageRuns.userId, context.userId),
        eq(aiPageRuns.requestId, requestIdSchema.parse(requestId)),
      ),
    )
    .get();
}

async function whyNotStarted(
  context: Context,
  input: z.output<typeof startSchema>,
): Promise<PageRunStart> {
  const { userId } = context;
  const [run, site, live, ledger] = await Promise.all([
    readPageRun(context, input.requestId),
    context.db.select({ id: sites.id }).from(sites).where(ownedSite(context, input.siteId)).get(),
    context.db
      .select({ id: aiPageRuns.id })
      .from(aiPageRuns)
      .where(
        and(
          eq(aiPageRuns.userId, userId),
          eq(aiPageRuns.status, 'running'),
          gt(aiPageRuns.startedAt, input.liveSince),
          notLike(aiPageRuns.requestId, PANEL_PATTERN),
        ),
      )
      .get(),
    context.db
      .select({ id: aiLedger.id })
      .from(aiLedger)
      .where(and(eq(aiLedger.userId, userId), eq(aiLedger.requestId, input.requestId)))
      .get(),
  ]);
  if (run) return { kind: 'repeat', run };
  if (!site) return { kind: 'missing' };
  if (live && input.exclusive) return { kind: 'busy' };
  return { kind: ledger ? 'conflict' : 'quota' };
}

export async function startPageRun(
  context: Context,
  input: z.input<typeof startSchema>,
): Promise<PageRunStart> {
  const parsed = startSchema.parse(input);
  const { requestId, siteId, day, credits, fallbackQuota, liveSince, action, exclusive } = parsed;
  const { userId } = context;
  const now = context.now();
  const slotFree = exclusive
    ? sql`and not exists (select 1 from ai_page_runs
        where user_id = ${userId} and status = 'running' and started_at > ${liveSince}
          and request_id not like ${PANEL_PATTERN})`
    : sql``;
  const insert = sql`insert or ignore into ai_page_runs
      (user_id, request_id, site_id, day, status, charged, refunded, started_at, action)
    select ${userId}, ${requestId}, ${siteId}, ${day}, 'running', ${credits}, 0, ${now}, ${action}
    where exists (select 1 from sites where id = ${siteId} and owner_user_id = ${userId})
      ${slotFree}
      and not exists (select 1 from ai_ledger where user_id = ${userId} and request_id = ${requestId})
      and (${credits} = 0 or ${usedOf(userId, day)} + ${credits} <= ${quotaOf(day, fallbackQuota)})`;
  const charge = { userId, day, requestId, action, credits, now };
  const statements =
    credits > 0 ? [insert, ...chargeStatements(charge, sql`changes() > 0`)] : [insert];
  const [inserted] = await batch(context, statements);
  if ((inserted?.meta.changes ?? 0) > 0) return { kind: 'started' };
  return whyNotStarted(context, parsed);
}

export async function savePageRun(
  context: Context,
  input: { requestId: string; siteId: string; site: Site; rev: number },
): Promise<'saved' | 'stale' | 'finished'> {
  const requestId = requestIdSchema.parse(input.requestId);
  const siteId = siteIdSchema.parse(input.siteId);
  const rev = revSchema.parse(input.rev);
  const json = draftJson(input.site, siteId);
  const { userId } = context;
  const now = context.now();
  const thisRun = sql`user_id = ${userId} and request_id = ${requestId}`;
  const [saved] = await batch(context, [
    sql`update site_drafts set json = ${json}, rev = rev + 1, updated_at = ${now}
      where site_id = ${siteId} and rev = ${rev}
        and exists (select 1 from sites where id = ${siteId} and owner_user_id = ${userId})
        and exists (select 1 from ai_page_runs where ${thisRun} and status = 'running')`,
    sql`update ai_page_runs set status = 'created', finished_at = ${now}
      where ${thisRun} and status = 'running' and changes() > 0`,
  ]);
  if ((saved?.meta.changes ?? 0) > 0) return 'saved';
  const run = await readPageRun(context, requestId);
  return run?.status === 'running' ? 'stale' : 'finished';
}

export async function completePageRun(context: Context, input: z.input<typeof completeSchema>) {
  const { requestId, result, keepOthers } = completeSchema.parse(input);
  const { userId } = context;
  const [completed] = await batch(context, [
    sql`update ai_page_runs set status = 'created', result = ${result}, finished_at = ${context.now()}
      where user_id = ${userId} and request_id = ${requestId} and status = 'running'`,
    ...(keepOthers
      ? []
      : [
          sql`update ai_page_runs set result = null
      where user_id = ${userId} and request_id <> ${requestId} and result is not null and changes() > 0`,
        ]),
  ]);
  return (completed?.meta.changes ?? 0) > 0;
}

export async function expireStaleRuns(
  context: Context,
  input: { liveSince: number; refundLimit: number },
) {
  const stale = await context.db
    .select({ requestId: aiPageRuns.requestId })
    .from(aiPageRuns)
    .where(
      and(
        eq(aiPageRuns.userId, context.userId),
        eq(aiPageRuns.status, 'running'),
        lte(aiPageRuns.startedAt, input.liveSince),
      ),
    )
    .all();
  return Promise.all(
    stale.map(({ requestId }) =>
      failPageRun(context, { requestId, error: 'ai.unavailable', refundLimit: input.refundLimit }),
    ),
  );
}

export async function failPageRun(context: Context, input: z.input<typeof failSchema>) {
  const { requestId, error, refundLimit } = failSchema.parse(input);
  const { userId } = context;
  const thisRun = sql`user_id = ${userId} and request_id = ${requestId}`;
  const [failed, refunded] = await batch(context, [
    sql`update ai_page_runs set status = 'failed', error = ${error}, finished_at = ${context.now()},
        refunded = (charged > 0 and (select count(*) from ai_page_runs as other
          where other.user_id = ${userId} and other.day = ai_page_runs.day and other.refunded = 1
            and (other.request_id like ${PANEL_PATTERN}) = (ai_page_runs.request_id like ${PANEL_PATTERN}))
          < ${refundLimit})
      where ${thisRun} and status = 'running'`,
    sql`delete from ai_ledger where ${thisRun} and changes() > 0
      and exists (select 1 from ai_page_runs where ${thisRun} and refunded = 1)`,
    sql`update ai_usage
      set credits_used = credits_used - (select charged from ai_page_runs where ${thisRun})
      where user_id = ${userId}
        and day = (select day from ai_page_runs where ${thisRun}) and changes() > 0`,
  ]);
  return {
    failed: (failed?.meta.changes ?? 0) > 0,
    refunded: (refunded?.meta.changes ?? 0) > 0,
  };
}
