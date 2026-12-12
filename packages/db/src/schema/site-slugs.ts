import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { siteReference } from './site-reference.ts';

export const siteSlugs = sqliteTable(
  'site_slugs',
  {
    slug: text('slug').primaryKey(),
    siteId: siteReference(),
    kind: text('kind', { enum: ['current', 'previous'] }).notNull(),
    releasedAt: integer('released_at'),
  },
  (table) => [
    index('site_slugs_site_idx').on(table.siteId),
    index('site_slugs_released_idx').on(table.releasedAt),
    uniqueIndex('site_slugs_one_current')
      .on(table.siteId)
      .where(sql`kind = 'current'`),
    check(
      'site_slugs_kind_check',
      sql`(${table.kind} = 'current' and ${table.releasedAt} is null) or (${table.kind} = 'previous' and ${table.releasedAt} is not null)`,
    ),
  ],
);
