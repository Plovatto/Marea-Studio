import { and, eq, gt, sql } from 'drizzle-orm';
import { z } from 'zod';
import { batch, ownedSite, type Context } from '../context.ts';
import { siteIdSchema } from '../ids.ts';
import { aiLedger, aiPageRuns, sites } from '../schema/index.ts';
import {
  chargeStatements,
  dayKey,
  quotaOf,
  quotaValue,
  requestIdSchema,
  usedOf,
} from './ai-credits.ts';

const PAGE_ACTION = 'create_page';

const startSchema = z.strictObject({
  requestId: requestIdSchema,
  siteId: siteIdSchema,
  day: dayKey,
  credits: z.int().min(0).max(100),
  fallbackQuota: quotaValue,
  liveSince: z.int().min(0),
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
  if (live) return { kind: 'busy' };
  return { kind: ledger ? 'conflict' : 'quota' };
}

export async function startPageRun(
  context: Context,
  input: z.input<typeof startSchema>,
): Promise<PageRunStart> {
  const parsed = startSchema.parse(input);
  const { requestId, siteId, day, credits, fallbackQuota, liveSince } = parsed;
  const { userId } = context;
  const now = context.now();
  const insert = sql`insert or ignore into ai_page_runs
      (user_id, request_id, site_id, day, status, charged, refunded, started_at)
    select ${userId}, ${requestId}, ${siteId}, ${day}, 'running', ${credits}, 0, ${now}
    where exists (select 1 from sites where id = ${siteId} and owner_user_id = ${userId})
      and not exists (select 1 from ai_page_runs
        where user_id = ${userId} and status = 'running' and started_at > ${liveSince})
      and not exists (select 1 from ai_ledger where user_id = ${userId} and request_id = ${requestId})
      and (${credits} = 0 or ${usedOf(userId, day)} + ${credits} <= ${quotaOf(day, fallbackQuota)})`;
  const charge = { userId, day, requestId, action: PAGE_ACTION, credits, now };
  const statements =
    credits > 0 ? [insert, ...chargeStatements(charge, sql`changes() > 0`)] : [insert];
  const [inserted] = await batch(context, statements);
  if ((inserted?.meta.changes ?? 0) > 0) return { kind: 'started' };
  return whyNotStarted(context, parsed);
}

export async function finishPageRun(context: Context, requestId: string) {
  const result = await context.db
    .update(aiPageRuns)
    .set({ status: 'created', finishedAt: context.now() })
    .where(
      and(
        eq(aiPageRuns.userId, context.userId),
        eq(aiPageRuns.requestId, requestIdSchema.parse(requestId)),
        eq(aiPageRuns.status, 'running'),
      ),
    )
    .run();
  return result.meta.changes > 0;
}

export async function failPageRun(context: Context, input: z.input<typeof failSchema>) {
  const { requestId, error, refundLimit } = failSchema.parse(input);
  const { userId } = context;
  const thisRun = sql`user_id = ${userId} and request_id = ${requestId}`;
  const [failed, refunded] = await batch(context, [
    sql`update ai_page_runs set status = 'failed', error = ${error}, finished_at = ${context.now()},
        refunded = (charged > 0 and (select count(*) from ai_page_runs as other
          where other.user_id = ${userId} and other.day = ai_page_runs.day and other.refunded = 1)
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
