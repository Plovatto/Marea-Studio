import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { and, eq, gt, gte, lt, lte, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { startOfUtcDay, utcDay } from './day.ts';
import {
  account,
  authLimits,
  invitation,
  member,
  organization,
  session,
  user,
  verification,
} from './schema/index.ts';

export function authDatabase(d1: D1Database) {
  return drizzleAdapter(drizzle(d1), {
    provider: 'sqlite',
    schema: { user, session, account, verification, organization, member, invitation },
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
        setWhere: sql`${authLimits.count} < ${limit.max}`,
      })
      .returning({ count: authLimits.count }),
  ]);
  return (row[0]?.count ?? Number.POSITIVE_INFINITY) <= limit.max;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function dailyCap(d1: D1Database, limit: { key: string; max: number; now: number }) {
  const key = `${limit.key}:${utcDay(limit.now)}`;
  return {
    clear: sql`delete from auth_limits where key = ${key} and expires_at <= ${limit.now}`,
    open: sql`coalesce((select count from auth_limits where key = ${key}), 0) < ${limit.max}`,
    spend: sql`insert into auth_limits (key, count, expires_at)
      select ${key}, 1, ${startOfUtcDay(limit.now) + DAY_MS} where changes() > 0
      on conflict (key) do update set count = count + 1`,
    reached: async () => {
      const row = await drizzle(d1)
        .select({ count: authLimits.count })
        .from(authLimits)
        .where(and(eq(authLimits.key, key), gt(authLimits.expiresAt, limit.now)))
        .get();
      return (row?.count ?? 0) >= limit.max;
    },
  };
}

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

interface Binding {
  scope: string;
  token: string;
}

const bindingKey = ({ scope, token }: Binding) => `bind:${scope}:${token}`;

export async function replaceBinding(
  d1: D1Database,
  binding: Binding & { windowMs: number; now: number },
): Promise<void> {
  const db = drizzle(d1);
  await db.batch([
    db
      .delete(authLimits)
      .where(
        and(
          gte(authLimits.key, `bind:${binding.scope}:`),
          lt(authLimits.key, `bind:${binding.scope};`),
        ),
      ),
    db.delete(authLimits).where(lte(authLimits.expiresAt, binding.now)),
    db.insert(authLimits).values({
      key: bindingKey(binding),
      count: 1,
      expiresAt: binding.now + binding.windowMs,
    }),
  ]);
}

export async function isBound(d1: D1Database, binding: Binding & { now: number }) {
  const row = await drizzle(d1)
    .select({ key: authLimits.key })
    .from(authLimits)
    .where(and(eq(authLimits.key, bindingKey(binding)), gt(authLimits.expiresAt, binding.now)))
    .get();
  return row !== undefined;
}

export async function dropBinding(d1: D1Database, binding: Binding): Promise<void> {
  await drizzle(d1)
    .delete(authLimits)
    .where(eq(authLimits.key, bindingKey(binding)))
    .run();
}
