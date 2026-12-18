import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { lte, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { startOfUtcDay, utcDay } from './day.ts';
import { account, authLimits, session, user, verification } from './schema/index.ts';

export function authDatabase(d1: D1Database) {
  return drizzleAdapter(drizzle(d1), {
    provider: 'sqlite',
    schema: { user, session, account, verification },
  });
}

export async function consumeLimit(
  d1: D1Database,
  limit: { key: string; max: number; windowMs: number; now: number },
): Promise<boolean> {
  const db = drizzle(d1);
  const expired = lte(authLimits.expiresAt, limit.now);
  const [, row] = await db.batch([
    db.delete(authLimits).where(expired),
    db
      .insert(authLimits)
      .values({ key: limit.key, count: 1, expiresAt: limit.now + limit.windowMs })
      .onConflictDoUpdate({
        target: authLimits.key,
        set: { count: sql`${authLimits.count} + 1` },
      })
      .returning({ count: authLimits.count }),
  ]);
  return (row[0]?.count ?? Number.POSITIVE_INFINITY) <= limit.max;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function consumeDailyLimit(
  d1: D1Database,
  limit: { key: string; max: number; now: number },
): Promise<boolean> {
  return consumeLimit(d1, {
    key: `${limit.key}:${utcDay(limit.now)}`,
    max: limit.max,
    windowMs: startOfUtcDay(limit.now) + DAY_MS - limit.now,
    now: limit.now,
  });
}
