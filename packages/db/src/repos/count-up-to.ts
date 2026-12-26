import { count, sql, type SQL } from 'drizzle-orm';
import type { SQLiteTable } from 'drizzle-orm/sqlite-core';
import { z } from 'zod';
import type { SiteScope } from '../context.ts';

const capSchema = z.int().positive();

export async function countUpTo(
  scope: SiteScope,
  table: SQLiteTable,
  where: SQL | undefined,
  cap: number | undefined,
) {
  if (cap === undefined) {
    const row = await scope.db.select({ total: count() }).from(table).where(where).get();
    return row?.total ?? 0;
  }
  const capped = scope.db
    .select({ one: sql<number>`1`.as('one') })
    .from(table)
    .where(where)
    .limit(capSchema.parse(cap) + 1)
    .as('capped');
  const row = await scope.db.select({ total: count() }).from(capped).get();
  return row?.total ?? 0;
}
