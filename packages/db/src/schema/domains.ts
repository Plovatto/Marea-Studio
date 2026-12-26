import { DOMAIN_LIMITS, DOMAIN_REASONS, DOMAIN_STATES } from '@marea/schema';
import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { siteReference } from './site-reference.ts';

const list = (values: readonly string[]) => sql.raw(values.map((value) => `'${value}'`).join(', '));

export const domains = sqliteTable(
  'domains',
  {
    id: text('id').primaryKey(),
    siteId: siteReference(),
    hostname: text('hostname').notNull(),
    state: text('state', { enum: DOMAIN_STATES }).notNull(),
    reason: text('reason', { enum: DOMAIN_REASONS }),
    providerId: text('provider_id'),
    challenge: text('challenge').notNull(),
    verifiedAt: integer('verified_at'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
    checkedAt: integer('checked_at'),
  },
  (table) => [
    uniqueIndex('domains_hostname_proved_unique')
      .on(table.hostname)
      .where(sql`verified_at is not null`),
    uniqueIndex('domains_site_hostname_unique').on(table.siteId, table.hostname),
    index('domains_hostname_idx').on(table.hostname),
    index('domains_check_idx').on(table.checkedAt),
    check('domains_state_check', sql`${table.state} in (${list(DOMAIN_STATES)})`),
    check(
      'domains_reason_check',
      sql`(${table.state} = 'error' and ${table.reason} is not null and ${table.reason} in (${list(DOMAIN_REASONS)})) or (${table.state} <> 'error' and ${table.reason} is null)`,
    ),
    check('domains_challenge_check', sql`length(${table.challenge}) between 16 and 64`),
    check(
      'domains_active_check',
      sql`${table.state} <> 'active' or ${table.verifiedAt} is not null`,
    ),
    check(
      'domains_hostname_check',
      sql`${table.hostname} = lower(${table.hostname}) and length(${table.hostname}) between 4 and ${sql.raw(String(DOMAIN_LIMITS.hostnameMax))}`,
    ),
  ],
);
