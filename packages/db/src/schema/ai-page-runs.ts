import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { sites } from './sites.ts';
import { user } from './users.ts';

export const PAGE_RUN_STATUSES = ['running', 'created', 'failed'] as const;

export const AI_RUN_ACTIONS = ['create_page', 'adjust'] as const;

export const aiPageRuns = sqliteTable(
  'ai_page_runs',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    requestId: text('request_id').notNull(),
    siteId: text('site_id')
      .notNull()
      .references(() => sites.id, { onDelete: 'cascade' }),
    day: text('day').notNull(),
    status: text('status', { enum: PAGE_RUN_STATUSES }).notNull(),
    error: text('error'),
    charged: integer('charged').notNull(),
    refunded: integer('refunded').notNull(),
    startedAt: integer('started_at').notNull(),
    finishedAt: integer('finished_at'),
    action: text('action', { enum: AI_RUN_ACTIONS }).notNull().default('create_page'),
    result: text('result'),
  },
  (table) => [
    uniqueIndex('ai_page_runs_request_unique').on(table.userId, table.requestId),
    index('ai_page_runs_user_idx').on(table.userId, table.status, table.startedAt),
    check('ai_page_runs_status_check', sql`${table.status} in ('running', 'created', 'failed')`),
    check('ai_page_runs_charged_check', sql`${table.charged} between 0 and 100`),
    check('ai_page_runs_refunded_check', sql`${table.refunded} in (0, 1)`),
    check('ai_page_runs_request_check', sql`length(${table.requestId}) between 8 and 64`),
    check(
      'ai_page_runs_error_check',
      sql`(${table.status} = 'failed') = (${table.error} is not null)`,
    ),
    check(
      'ai_page_runs_day_check',
      sql`${table.day} glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`,
    ),
    check('ai_page_runs_action_check', sql`${table.action} in ('create_page', 'adjust')`),
    check(
      'ai_page_runs_result_check',
      sql`${table.result} is null or length(${table.result}) <= 32768`,
    ),
  ],
);
