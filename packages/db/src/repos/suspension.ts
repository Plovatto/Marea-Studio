import { and, eq, isNotNull, isNull } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { z } from 'zod';
import { DbError } from '../errors.ts';
import { siteIdSchema } from '../ids.ts';
import { sites } from '../schema/index.ts';

const instantSchema = z.int().positive();

async function setSuspension(
  d1: D1Database,
  siteId: string,
  suspendedAt: number | null,
  from: ReturnType<typeof isNull>,
) {
  const id = siteIdSchema.parse(siteId);
  const db = drizzle(d1);
  const changed = await db
    .update(sites)
    .set({ suspendedAt })
    .where(and(eq(sites.id, id), from))
    .returning({ id: sites.id });
  if (changed.length === 0 && !(await db.select().from(sites).where(eq(sites.id, id)).get())) {
    throw new DbError('NOT_FOUND');
  }
  return { changed: changed.length > 0 };
}

export async function suspendSite(d1: D1Database, siteId: string, at: number) {
  return setSuspension(d1, siteId, instantSchema.parse(at), isNull(sites.suspendedAt));
}

export async function restoreSite(d1: D1Database, siteId: string) {
  return setSuspension(d1, siteId, null, isNotNull(sites.suspendedAt));
}

export async function isSiteSuspended(d1: D1Database, siteId: string) {
  const row = await drizzle(d1)
    .select({ id: sites.id })
    .from(sites)
    .where(and(eq(sites.id, siteId), isNotNull(sites.suspendedAt)))
    .get();
  return row !== undefined;
}

export function assertNotSuspended(site: { suspendedAt: number | null }) {
  if (site.suspendedAt !== null) throw new DbError('SITE_SUSPENDED');
}
