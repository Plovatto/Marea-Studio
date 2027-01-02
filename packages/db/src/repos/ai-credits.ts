import { and, eq, sql, type SQL } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { z } from 'zod';
import { batch, type Context } from '../context.ts';
import { DbError } from '../errors.ts';
import { aiLedger, aiQuotaConfig, aiUsage } from '../schema/index.ts';

const isRealDay = (day: string) => {
  const parsed = Date.parse(day);
  return !Number.isNaN(parsed) && new Date(parsed).toISOString().slice(0, 10) === day;
};

export const dayKey = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(isRealDay);

export const quotaValue = z.int().min(1).max(1000);

export const requestIdSchema = z.string().regex(/^[A-Za-z0-9_-]{8,64}$/);

const consumeSchema = z.strictObject({
  day: dayKey,
  requestId: requestIdSchema,
  action: z.string().regex(/^[a-z_]{1,32}$/),
  credits: z.int().min(1).max(100),
  fallbackQuota: quotaValue,
});

const usageSchema = z.strictObject({ day: dayKey, fallbackQuota: quotaValue });

const dailyQuotaSchema = z.strictObject({
  day: dayKey,
  poolCredits: z.int().min(0).max(10_000_000),
  activeUsers: z.int().min(0).max(10_000_000),
  quotaPerUser: quotaValue,
  computedAt: z.int().min(0),
});

export const quotaOf = (day: string, fallbackQuota: number) =>
  sql`coalesce((select quota_per_user from ai_quota_config where day = ${day}), ${fallbackQuota})`;

export const usedOf = (userId: string, day: string) =>
  sql`coalesce((select credits_used from ai_usage where user_id = ${userId} and day = ${day}), 0)`;

export const activeUsersOn = (day: string) =>
  sql`(select count(*) from ai_usage where day = ${day} and credits_used > 0)`;

export const creditsUsedOn = (day: string) =>
  sql`(select coalesce(sum(credits_used), 0) from ai_usage where day = ${day})`;

export interface Charge {
  userId: string;
  day: string;
  requestId: string;
  action: string;
  credits: number;
  now: number;
}

export const chargeStatements = (charge: Charge, condition: SQL) => [
  sql`insert or ignore into ai_ledger (user_id, day, request_id, action, credits, created_at)
    select ${charge.userId}, ${charge.day}, ${charge.requestId}, ${charge.action}, ${charge.credits}, ${charge.now}
    where ${condition}`,
  sql`insert into ai_usage (user_id, day, credits_used)
    select ${charge.userId}, ${charge.day}, ${charge.credits} where changes() > 0
    on conflict (user_id, day) do update set credits_used = credits_used + excluded.credits_used`,
];

export async function readCreditUsage(context: Context, input: z.input<typeof usageSchema>) {
  const { day, fallbackQuota } = usageSchema.parse(input);
  const [used, config] = await Promise.all([
    context.db
      .select({ creditsUsed: aiUsage.creditsUsed })
      .from(aiUsage)
      .where(and(eq(aiUsage.userId, context.userId), eq(aiUsage.day, day)))
      .get(),
    context.db
      .select({ quotaPerUser: aiQuotaConfig.quotaPerUser })
      .from(aiQuotaConfig)
      .where(eq(aiQuotaConfig.day, day))
      .get(),
  ]);
  return { used: used?.creditsUsed ?? 0, quota: config?.quotaPerUser ?? fallbackQuota };
}

export async function consumeCredits(context: Context, input: z.input<typeof consumeSchema>) {
  const { day, requestId, action, credits, fallbackQuota } = consumeSchema.parse(input);
  const { userId } = context;
  const charge = { userId, day, requestId, action, credits, now: context.now() };
  const [added] = await batch(
    context,
    chargeStatements(
      charge,
      sql`${usedOf(userId, day)} + ${credits} <= ${quotaOf(day, fallbackQuota)}`,
    ),
  );
  const applied = (added?.meta.changes ?? 0) > 0;
  const entry = await context.db
    .select({ day: aiLedger.day, action: aiLedger.action, credits: aiLedger.credits })
    .from(aiLedger)
    .where(and(eq(aiLedger.userId, userId), eq(aiLedger.requestId, requestId)))
    .get();
  if (!entry) throw new DbError('AI_QUOTA_REACHED');
  if (entry.action !== action || entry.credits !== credits) throw new DbError('CONFLICT');
  return { applied, ...(await readCreditUsage(context, { day: entry.day, fallbackQuota })) };
}

export async function hasDailyQuota(d1: D1Database, day: string) {
  const row = await drizzle(d1)
    .select({ day: aiQuotaConfig.day })
    .from(aiQuotaConfig)
    .where(eq(aiQuotaConfig.day, dayKey.parse(day)))
    .get();
  return row !== undefined;
}

export async function countActiveUsers(d1: D1Database, day: string) {
  const [result] = await batch({ d1 }, [sql`select ${activeUsersOn(dayKey.parse(day))} as total`]);
  return z.object({ total: z.int().min(0) }).parse(result?.results[0]).total;
}

export async function saveDailyQuota(d1: D1Database, input: z.input<typeof dailyQuotaSchema>) {
  const quota = dailyQuotaSchema.parse(input);
  const result = await drizzle(d1).insert(aiQuotaConfig).values(quota).onConflictDoNothing().run();
  return result.meta.changes > 0;
}
