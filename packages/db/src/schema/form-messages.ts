import { CONTACT_MESSAGE_STATUSES, LIMITS } from '@marea/schema';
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
import { siteReference } from './site-reference.ts';

const statuses = CONTACT_MESSAGE_STATUSES.map((status) => `'${status}'`).join(', ');

export const formMessages = sqliteTable(
  'form_messages',
  {
    id: text('id').primaryKey(),
    siteId: siteReference(),
    requestId: text('request_id').notNull(),
    status: text('status').notNull(),
    answers: text('answers').notNull(),
    size: integer('size').notNull(),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('form_messages_request_unique').on(table.siteId, table.requestId),
    index('form_messages_site_idx').on(table.siteId, table.id),
    check('form_messages_status_check', sql`${table.status} in (${sql.raw(statuses)})`),
    check('form_messages_request_check', sql`length(${table.requestId}) between 16 and 64`),
    check(
      'form_messages_size_check',
      sql`${table.size} between 2 and ${sql.raw(String(LIMITS.contactMessageBytes))}`,
    ),
  ],
);

export const siteNotices = sqliteTable(
  'site_notices',
  {
    siteId: siteReference(),
    day: text('day').notNull(),
    sentAt: integer('sent_at'),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.siteId, table.day] }),
    index('site_notices_day_idx').on(table.day),
    check(
      'site_notices_day_check',
      sql`${table.day} glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`,
    ),
  ],
);
