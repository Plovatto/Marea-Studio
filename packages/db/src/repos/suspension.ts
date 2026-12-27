import { and, eq, isNotNull } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { DbError } from '../errors.ts';
import { sites } from '../schema/index.ts';
import { suspensionSql } from '../suspension-sql.ts';

async function setSuspension(d1: D1Database, siteId: string, suspendedAt: number | null) {
  const { sql, params } = suspensionSql(siteId, suspendedAt);
  const result = await d1
    .prepare(sql)
    .bind(...params)
    .run();
  const changed = result.meta.changes > 0;
  if (!changed && !(await drizzle(d1).select().from(sites).where(eq(sites.id, siteId)).get())) {
    throw new DbError('NOT_FOUND');
  }
  return { changed };
}

export const suspendSite = (d1: D1Database, siteId: string, at: number) =>
  setSuspension(d1, siteId, at);

export const restoreSite = (d1: D1Database, siteId: string) => setSuspension(d1, siteId, null);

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
