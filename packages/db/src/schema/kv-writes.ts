import { sql } from 'drizzle-orm';
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const kvWrites = sqliteTable(
  'kv_writes',
  {
    day: text('day').primaryKey(),
    count: integer('count').notNull(),
  },
  (table) => [check('kv_writes_count_check', sql`${table.count} > 0`)],
);
