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
import { DAY_MS } from '@marea/schema';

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

const SIGN_IN_ATTEMPTS = 3;

interface SignInBinding {
  scope: string;
  binding: string;
}

export type SignInCodeCheck = 'missing' | 'expired' | 'too_many' | 'wrong' | 'ok';

const signInIdentifier = ({ scope, binding }: SignInBinding) => `signin:${scope}:${binding}`;
const attemptsKey = ({ scope, binding }: SignInBinding) => `signin-attempts:${scope}:${binding}`;

export async function storeSignInCode(
  d1: D1Database,
  input: SignInBinding & { codeHash: string; windowMs: number; now: number },
): Promise<void> {
  const db = drizzle(d1);
  const identifier = signInIdentifier(input);
  const now = new Date(input.now);
  const expiresAt = new Date(input.now + input.windowMs);
  await db.batch([
    db
      .delete(verification)
      .where(
        and(
          gte(verification.identifier, 'signin:'),
          lt(verification.identifier, 'signin;'),
          lte(verification.expiresAt, now),
        ),
      ),
    db.delete(authLimits).where(eq(authLimits.key, attemptsKey(input))),
    db
      .insert(verification)
      .values({
        id: identifier,
        identifier,
        value: input.codeHash,
        expiresAt,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: verification.id,
        set: { value: input.codeHash, expiresAt, updatedAt: now },
      }),
  ]);
}

export async function forgetSignInCode(d1: D1Database, target: SignInBinding): Promise<void> {
  const db = drizzle(d1);
  await db.batch([
    db.delete(verification).where(eq(verification.identifier, signInIdentifier(target))),
    db.delete(authLimits).where(eq(authLimits.key, attemptsKey(target))),
  ]);
}

export async function checkSignInCode(
  d1: D1Database,
  input: SignInBinding & { codeHash: string; now: number },
): Promise<SignInCodeCheck> {
  const db = drizzle(d1);
  const row = await db
    .select({ value: verification.value, expiresAt: verification.expiresAt })
    .from(verification)
    .where(eq(verification.identifier, signInIdentifier(input)))
    .get();
  if (!row) return 'missing';
  if (row.expiresAt.getTime() <= input.now) {
    await forgetSignInCode(d1, input);
    return 'expired';
  }
  const allowed = await consumeLimit(d1, {
    key: attemptsKey(input),
    max: SIGN_IN_ATTEMPTS,
    windowMs: row.expiresAt.getTime() - input.now,
    now: input.now,
  });
  if (!allowed) {
    await forgetSignInCode(d1, input);
    return 'too_many';
  }
  if (row.value !== input.codeHash) return 'wrong';
  const [spent] = await db
    .delete(verification)
    .where(eq(verification.identifier, signInIdentifier(input)))
    .returning({ id: verification.id });
  await db
    .delete(authLimits)
    .where(eq(authLimits.key, attemptsKey(input)))
    .run();
  return spent ? 'ok' : 'missing';
}
