import {
  CHARGE_STATUSES,
  LIMITS,
  nameFoldPairs,
  SUBSCRIBER_STATUSES,
  SUBSCRIPTION_CYCLES,
} from '@marea/schema';
import { desc, sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
  type SQLiteColumn,
} from 'drizzle-orm/sqlite-core';
import { siteReference } from './site-reference.ts';

const quoted = (value: string) => `'${value}'`;

const oneOf = (column: SQLiteColumn, values: readonly string[]) =>
  sql`${column} in (${sql.raw(values.map(quoted).join(', '))})`;

export const MAX_SUBSCRIPTION_MINOR = LIMITS.priceMinor * 12;

const foldWith = (start: string, pairs: ReturnType<typeof nameFoldPairs>) =>
  sql.raw(
    pairs.reduce(
      (expression, [form, letter]) => `replace(${expression}, '${form}', '${letter}')`,
      start,
    ),
  );

const FOLD_STEP = 58;

export const subscribers = sqliteTable(
  'subscribers',
  {
    id: text('id').primaryKey(),
    siteId: siteReference(),
    planId: text('plan_id').notNull(),
    cycle: text('cycle').notNull(),
    amountMinor: integer('amount_minor').notNull(),
    currency: text('currency').notNull(),
    name: text('name').notNull(),
    nameFoldA: text('name_fold_a').generatedAlwaysAs(
      foldWith(
        "replace(replace(lower(name), char(9), ' '), char(160), ' ')",
        nameFoldPairs().slice(0, FOLD_STEP),
      ),
      { mode: 'virtual' },
    ),
    nameFoldB: text('name_fold_b').generatedAlwaysAs(
      foldWith('name_fold_a', nameFoldPairs().slice(FOLD_STEP, 2 * FOLD_STEP)),
      { mode: 'virtual' },
    ),
    nameKey: text('name_key').generatedAlwaysAs(
      foldWith('name_fold_b', nameFoldPairs().slice(2 * FOLD_STEP)),
      { mode: 'virtual' },
    ),
    email: text('email').notNull(),
    status: text('status').notNull(),
    statusAt: integer('status_at').notNull(),
    asaasCustomerId: text('asaas_customer_id'),
    asaasSubscriptionId: text('asaas_subscription_id'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('subscribers_open_email_unique')
      .on(table.siteId, table.email)
      .where(sql`${table.status} <> 'canceled'`),
    uniqueIndex('subscribers_asaas_unique').on(table.siteId, table.asaasSubscriptionId),
    index('subscribers_site_name_key_idx')
      .on(table.siteId, table.nameKey, table.id, table.asaasSubscriptionId)
      .where(sql`${table.asaasSubscriptionId} is not null`),
    index('subscribers_site_created_idx').on(table.siteId, desc(table.createdAt), table.id),
    check('subscribers_status_check', oneOf(table.status, SUBSCRIBER_STATUSES)),
    check('subscribers_cycle_check', oneOf(table.cycle, SUBSCRIPTION_CYCLES)),
    check('subscribers_currency_check', sql`${table.currency} = 'BRL'`),
    check(
      'subscribers_amount_check',
      sql`${table.amountMinor} between 1 and ${sql.raw(String(MAX_SUBSCRIPTION_MINOR))}`,
    ),
    check('subscribers_name_check', sql`length(${table.name}) between 1 and 100`),
    check('subscribers_email_check', sql`length(${table.email}) between 3 and 254`),
  ],
);

export const charges = sqliteTable(
  'charges',
  {
    siteId: siteReference(),
    asaasPaymentId: text('asaas_payment_id').notNull(),
    subscriberId: text('subscriber_id')
      .notNull()
      .references(() => subscribers.id, { onDelete: 'cascade' }),
    status: text('status').notNull(),
    amountMinor: integer('amount_minor').notNull(),
    dueDate: text('due_date').notNull(),
    eventAt: integer('event_at').notNull(),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.siteId, table.asaasPaymentId] }),
    index('charges_subscriber_idx').on(table.subscriberId),
    index('charges_site_due_idx').on(table.siteId, desc(table.dueDate), table.asaasPaymentId),
    check('charges_status_check', oneOf(table.status, CHARGE_STATUSES)),
    check(
      'charges_amount_check',
      sql`${table.amountMinor} between 0 and ${sql.raw(String(MAX_SUBSCRIPTION_MINOR))}`,
    ),
    check(
      'charges_due_check',
      sql`${table.dueDate} glob '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`,
    ),
  ],
);
