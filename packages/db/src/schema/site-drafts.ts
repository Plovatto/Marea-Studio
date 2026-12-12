import { sql } from 'drizzle-orm';
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { siteReference } from './site-reference.ts';

export const siteDrafts = sqliteTable(
  'site_drafts',
  {
    siteId: siteReference().primaryKey(),
    json: text('json').notNull(),
    rev: integer('rev').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    check('site_drafts_rev_check', sql`${table.rev} >= 1`),
    check('site_drafts_size_check', sql`length(cast(${table.json} as blob)) <= 262144`),
    check('site_drafts_json_check', sql`json_valid(${table.json})`),
  ],
);
