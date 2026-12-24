import { LIMITS, TESTIMONIAL_STATUSES } from '@marea/schema';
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

const statuses = TESTIMONIAL_STATUSES.map((status) => `'${status}'`).join(', ');

export const testimonialSubmissions = sqliteTable(
  'testimonial_submissions',
  {
    id: text('id').notNull(),
    siteId: siteReference(),
    requestId: text('request_id').notNull(),
    status: text('status').notNull(),
    author: text('author').notNull(),
    role: text('role').notNull(),
    text: text('text').notNull(),
    showName: integer('show_name').notNull(),
    lang: text('lang').notNull(),
    consentVersion: text('consent_version').notNull(),
    consentText: text('consent_text').notNull(),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.siteId, table.id] }),
    uniqueIndex('testimonial_submissions_request_unique').on(table.siteId, table.requestId),
    index('testimonial_submissions_status_idx').on(table.siteId, table.status, table.id),
    check('testimonial_submissions_status_check', sql`${table.status} in (${sql.raw(statuses)})`),
    check(
      'testimonial_submissions_request_check',
      sql`length(${table.requestId}) between 16 and 64`,
    ),
    check(
      'testimonial_submissions_author_check',
      sql`length(${table.author}) between 1 and ${sql.raw(String(LIMITS.signature))}`,
    ),
    check(
      'testimonial_submissions_role_check',
      sql`length(${table.role}) between 0 and ${sql.raw(String(LIMITS.signature))}`,
    ),
    check(
      'testimonial_submissions_text_check',
      sql`length(${table.text}) between 1 and ${sql.raw(String(LIMITS.text))}`,
    ),
    check('testimonial_submissions_show_name_check', sql`${table.showName} in (0, 1)`),
    check('testimonial_submissions_lang_check', sql`length(${table.lang}) between 2 and 7`),
    check('testimonial_submissions_version_check', sql`length(${table.consentVersion}) = 16`),
    check(
      'testimonial_submissions_consent_check',
      sql`length(${table.consentText}) between 1 and ${sql.raw(String(LIMITS.newsletterConsent))}`,
    ),
  ],
);
