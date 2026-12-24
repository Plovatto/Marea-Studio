import { LIMITS } from '@marea/schema';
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

export const mailingContacts = sqliteTable(
  'mailing_contacts',
  {
    id: text('id').notNull(),
    siteId: siteReference(),
    requestId: text('request_id').notNull(),
    email: text('email').notNull(),
    consentText: text('consent_text').notNull(),
    consentVersion: text('consent_version').notNull(),
    consentedAt: integer('consented_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.siteId, table.id] }),
    uniqueIndex('mailing_contacts_email_unique').on(table.siteId, table.email),
    uniqueIndex('mailing_contacts_request_unique').on(table.siteId, table.requestId),
    check('mailing_contacts_email_check', sql`length(${table.email}) between 3 and 254`),
    check('mailing_contacts_lower_check', sql`${table.email} = lower(${table.email})`),
    check('mailing_contacts_request_check', sql`length(${table.requestId}) between 16 and 64`),
    check(
      'mailing_contacts_consent_check',
      sql`length(${table.consentText}) between 1 and ${sql.raw(String(LIMITS.newsletterConsent))}`,
    ),
    check('mailing_contacts_version_check', sql`length(${table.consentVersion}) = 16`),
  ],
);
