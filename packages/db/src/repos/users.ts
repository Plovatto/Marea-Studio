import type { LANGUAGES } from '@marea/schema';
import { and, eq, isNull, or } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { user } from '../schema/index.ts';

type Locale = (typeof LANGUAGES)[number];

export async function findUserLocale(d1: D1Database, by: { id: string } | { email: string }) {
  const owner = 'id' in by ? eq(user.id, by.id) : eq(user.email, by.email);
  const row = await drizzle(d1).select({ locale: user.locale }).from(user).where(owner).get();
  return row?.locale ?? null;
}

export async function userExists(d1: D1Database, email: string) {
  const row = await drizzle(d1)
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, email))
    .get();
  return row !== undefined;
}

export async function saveChosenLocale(d1: D1Database, userId: string, locale: Locale) {
  await drizzle(d1)
    .update(user)
    .set({ locale, localeSource: 'chosen' })
    .where(eq(user.id, userId))
    .run();
}

export async function saveDetectedLocale(d1: D1Database, userId: string, locale: Locale) {
  const followsBrowser = or(isNull(user.localeSource), eq(user.localeSource, 'detected'));
  await drizzle(d1)
    .update(user)
    .set({ locale, localeSource: 'detected' })
    .where(and(eq(user.id, userId), followsBrowser))
    .run();
}
