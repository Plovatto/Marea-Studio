import { sql } from 'drizzle-orm';
import {
  check,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';
import { siteReference } from './site-reference.ts';
import { user } from './users.ts';

export const siteVersions = sqliteTable(
  'site_versions',
  {
    siteId: siteReference(),
    version: integer('version').notNull(),
    r2Prefix: text('r2_prefix').notNull(),
    publishedAt: integer('published_at').notNull(),
    publishedBy: text('published_by')
      .notNull()
      .references(() => user.id),
    draftRev: integer('draft_rev').notNull(),
    contentHash: text('content_hash').notNull().default(''),
    state: text('state', { enum: ['pending', 'live'] }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.siteId, table.version] }),
    uniqueIndex('site_versions_draft_rev_unique').on(table.siteId, table.draftRev),
    check('site_versions_number_check', sql`${table.version} >= 1 and ${table.draftRev} >= 1`),
    check('site_versions_state_check', sql`${table.state} in ('pending', 'live')`),
    check(
      'site_versions_prefix_check',
      sql`${table.r2Prefix} = 'sites/' || ${table.siteId} || '/v' || ${table.version} || '/'`,
    ),
  ],
);
