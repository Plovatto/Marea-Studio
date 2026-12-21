import {
  creditActionSchema,
  creditsFor,
  dailyQuota,
  previousQuotaDay,
  QUOTA_MINIMUM,
  quotaDay,
} from '@marea/ai';
import {
  consumeCredits,
  countActiveUsers,
  DbError,
  hasDailyQuota,
  readCreditUsage,
  requestIdSchema,
  saveDailyQuota,
  type Context,
} from '@marea/db';
import { z } from 'zod';
import { appEnv } from '../auth/services.server.ts';
import { contextFor } from '../sites/context.server.ts';
import { keyStatus } from './key.server.ts';

const spendSchema = z.strictObject({
  requestId: requestIdSchema,
  action: creditActionSchema,
});

export async function refreshDailyQuota(now: number) {
  const { DB, AI_DAILY_POOL_CREDITS: poolCredits } = appEnv();
  const day = quotaDay(now);
  if (await hasDailyQuota(DB, day)) return false;
  const activeUsers = await countActiveUsers(DB, previousQuotaDay(day));
  return saveDailyQuota(DB, {
    day,
    poolCredits,
    activeUsers,
    quotaPerUser: dailyQuota({ pool: poolCredits, activeUsers }),
    computedAt: now,
  });
}

export async function creditUsage(context: Context, now: number) {
  await refreshDailyQuota(now);
  return readCreditUsage(context, { day: quotaDay(now), fallbackQuota: QUOTA_MINIMUM });
}

export async function aiStatus(userId: string) {
  const [aiUsage, key] = await Promise.all([
    creditUsage(contextFor(userId), Date.now()),
    keyStatus(userId),
  ]);
  return { aiUsage, aiKeyConnected: key.connected };
}

export async function spendCredits(userId: string, input: unknown, now: number) {
  const parsed = spendSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'request.invalid' } as const;
  const { requestId, action } = parsed.data;
  try {
    await refreshDailyQuota(now);
    const result = await consumeCredits(contextFor(userId), {
      day: quotaDay(now),
      requestId,
      action,
      credits: creditsFor(action),
      fallbackQuota: QUOTA_MINIMUM,
    });
    return { ok: true, ...result } as const;
  } catch (error) {
    if (error instanceof DbError && error.code === 'AI_QUOTA_REACHED') {
      return { ok: false, error: 'ai.quota_reached' } as const;
    }
    if (error instanceof DbError && error.code === 'CONFLICT') {
      return { ok: false, error: 'ai.request_conflict' } as const;
    }
    throw error;
  }
}
