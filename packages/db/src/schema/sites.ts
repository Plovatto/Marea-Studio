import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { user } from './users.ts';

export const sites = sqliteTable(
  'sites',
  {
    id: text('id').primaryKey(),
    ownerUserId: text('owner_user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'restrict' }),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    status: text('status', { enum: ['draft', 'published'] }).notNull(),
    createdAt: integer('created_at').notNull(),
    slugChangedAt: integer('slug_changed_at'),
    suspendedAt: integer('suspended_at'),
  },
  (table) => [
    uniqueIndex('sites_slug_unique').on(table.slug),
    index('sites_owner_idx').on(table.ownerUserId),
    check('sites_status_check', sql`${table.status} in ('draft', 'published')`),
    check(
      'sites_slug_check',
      sql`length(${table.slug}) between 3 and 32 and ${table.slug} not glob '*[^a-z0-9-]*' and ${table.slug} not like '-%' and ${table.slug} not like '%-' and instr(${table.slug}, '--') = 0`,
    ),
    check('sites_name_check', sql`length(trim(${table.name})) between 1 and 60`),
  ],
);
