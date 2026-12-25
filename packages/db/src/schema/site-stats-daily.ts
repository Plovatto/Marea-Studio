import { STATISTICS_KINDS } from '@marea/schema';
import { sql } from 'drizzle-orm';
import { check, index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { siteReference } from './site-reference.ts';

const kinds = STATISTICS_KINDS.map((kind) => `'${kind}'`).join(', ');

export const siteStatsDaily = sqliteTable(
  'site_stats_daily',
  {
    siteId: siteReference(),
    day: text('day').notNull(),
    kind: text('kind').notNull(),
    target: text('target').notNull(),
    count: integer('count').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.siteId, table.day, table.kind, table.target] }),
    index('site_stats_daily_day_idx').on(table.day),
    check('site_stats_daily_kind_check', sql`${table.kind} in (${sql.raw(kinds)})`),
    check('site_stats_daily_day_check', sql`length(${table.day}) = 10`),
    check('site_stats_daily_target_check', sql`length(${table.target}) <= 40`),
    check(
      'site_stats_daily_visit_target_check',
      sql`${table.kind} <> 'visit' or ${table.target} = ''`,
    ),
    check('site_stats_daily_count_check', sql`${table.count} >= 1`),
  ],
);
