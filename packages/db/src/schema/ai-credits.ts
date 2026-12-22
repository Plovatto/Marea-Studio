import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';
import { user } from './users.ts';

export const aiUsage = sqliteTable(
  'ai_usage',
  {
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    day: text('day').notNull(),
    creditsUsed: integer('credits_used').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.day] }),
    check('ai_usage_credits_check', sql`${table.creditsUsed} >= 0`),
    check(
      'ai_usage_day_check',
      sql`${table.day} glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`,
    ),
    index('ai_usage_day_idx').on(table.day),
  ],
);

export const aiLedger = sqliteTable(
  'ai_ledger',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    day: text('day').notNull(),
    requestId: text('request_id').notNull(),
    action: text('action').notNull(),
    credits: integer('credits').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('ai_ledger_request_unique').on(table.userId, table.requestId),
    index('ai_ledger_day_idx').on(table.userId, table.day),
    check('ai_ledger_credits_check', sql`${table.credits} between 1 and 100`),
    check('ai_ledger_request_check', sql`length(${table.requestId}) between 8 and 64`),
    check('ai_ledger_action_check', sql`${table.action} in ('create_page', 'adjust', 'translate')`),
    check(
      'ai_ledger_day_check',
      sql`${table.day} glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`,
    ),
  ],
);

export const aiQuotaConfig = sqliteTable(
  'ai_quota_config',
  {
    day: text('day').primaryKey(),
    poolCredits: integer('pool_credits').notNull(),
    activeUsers: integer('active_users').notNull(),
    quotaPerUser: integer('quota_per_user').notNull(),
    computedAt: integer('computed_at').notNull(),
  },
  (table) => [
    check('ai_quota_config_pool_check', sql`${table.poolCredits} >= 0`),
    check('ai_quota_config_users_check', sql`${table.activeUsers} >= 0`),
    check('ai_quota_config_quota_check', sql`${table.quotaPerUser} between 1 and 1000`),
  ],
);
