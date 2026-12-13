import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const authLimits = sqliteTable(
  'auth_limits',
  {
    key: text('key').primaryKey(),
    count: integer('count').notNull(),
    expiresAt: integer('expires_at').notNull(),
  },
  (table) => [
    check('auth_limits_count_check', sql`${table.count} > 0`),
    index('auth_limits_expires_idx').on(table.expiresAt),
  ],
);
