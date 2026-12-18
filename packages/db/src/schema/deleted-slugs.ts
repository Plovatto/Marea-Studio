import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const deletedSlugs = sqliteTable(
  'deleted_slugs',
  {
    slug: text('slug').primaryKey(),
    siteId: text('site_id').notNull(),
    ownerUserId: text('owner_user_id').notNull(),
    deletedAt: integer('deleted_at').notNull(),
    reservedUntil: integer('reserved_until').notNull(),
  },
  (table) => [
    index('deleted_slugs_site_idx').on(table.siteId),
    index('deleted_slugs_reserved_idx').on(table.reservedUntil),
    check('deleted_slugs_period_check', sql`${table.reservedUntil} > ${table.deletedAt}`),
  ],
);
