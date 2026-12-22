import { and, eq, inArray, type SQL } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { SQLiteSyncDialect, type SQLiteColumn } from 'drizzle-orm/sqlite-core';
import { sites } from './schema/index.ts';

const dialect = new SQLiteSyncDialect();

export function openContext(options: { d1: D1Database; userId: string; now?: () => number }) {
  return {
    d1: options.d1,
    db: drizzle(options.d1),
    userId: options.userId,
    now: options.now ?? Date.now,
  };
}

export type Context = ReturnType<typeof openContext>;

export function openSiteScope(options: { d1: D1Database; now?: () => number }) {
  return { d1: options.d1, db: drizzle(options.d1), now: options.now ?? Date.now };
}

export type SiteScope = ReturnType<typeof openSiteScope>;

export function ownedSite(context: Context, siteId: string) {
  return and(eq(sites.id, siteId), eq(sites.ownerUserId, context.userId));
}

export function inOwnedSite(context: Context, siteId: string, column: SQLiteColumn): SQL {
  return inArray(
    column,
    context.db.select({ id: sites.id }).from(sites).where(ownedSite(context, siteId)),
  );
}

export function batch(context: Pick<Context, 'd1'>, queries: SQL[]) {
  return context.d1.batch(
    queries.map((query) => {
      const { sql, params } = dialect.sqlToQuery(query);
      return context.d1.prepare(sql).bind(...params);
    }),
  );
}
