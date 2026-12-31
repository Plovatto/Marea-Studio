import { BOOKING_STATUSES, LIMITS, MINUTE_MS } from '@marea/schema';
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

const statuses = BOOKING_STATUSES.map((status) => `'${status}'`).join(', ');

const PHONE_DIGITS_EXPRESSION =
  "replace(replace(replace(replace(replace(replace(phone, ' ', ''), '+', ''), '(', ''), ')', ''), '.', ''), '-', '')";

const CELL_MS = LIMITS.bookingCellMinutes * MINUTE_MS;

export const bookings = sqliteTable(
  'bookings',
  {
    id: text('id').primaryKey(),
    siteId: siteReference(),
    requestId: text('request_id').notNull(),
    serviceId: text('service_id').notNull(),
    serviceName: text('service_name').notNull(),
    minutes: integer('minutes').notNull(),
    startAt: integer('start_at').notNull(),
    status: text('status').notNull(),
    name: text('name').notNull(),
    phone: text('phone').notNull(),
    phoneDigits: text('phone_digits').generatedAlwaysAs(sql.raw(PHONE_DIGITS_EXPRESSION), {
      mode: 'virtual',
    }),
    email: text('email').notNull(),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('bookings_request_unique').on(table.siteId, table.requestId),
    index('bookings_site_start_idx').on(table.siteId, table.startAt),
    index('bookings_site_status_start_idx').on(table.siteId, table.status, table.startAt),
    index('bookings_guest_phone_idx')
      .on(table.siteId, table.phoneDigits, table.startAt)
      .where(sql.raw("phone_digits <> ''")),
    index('bookings_guest_email_idx')
      .on(table.siteId, table.email, table.startAt)
      .where(sql.raw("email <> ''")),
    index('bookings_start_idx').on(table.startAt),
    index('bookings_pending_idx').on(table.createdAt).where(sql.raw("status = 'pending'")),
    check('bookings_status_check', sql`${table.status} in (${sql.raw(statuses)})`),
    check('bookings_request_check', sql`length(${table.requestId}) between 16 and 64`),
    check(
      'bookings_minutes_check',
      sql`${table.minutes} > 0 and ${table.minutes} % ${sql.raw(String(LIMITS.bookingCellMinutes))} = 0`,
    ),
    check('bookings_start_check', sql`${table.startAt} % ${sql.raw(String(CELL_MS))} = 0`),
    check(
      'bookings_name_check',
      sql`length(${table.name}) between 1 and ${sql.raw(String(LIMITS.bookingName))}`,
    ),
    check('bookings_contact_check', sql`${table.phone} <> '' or ${table.email} <> ''`),
  ],
);

export const bookingSlots = sqliteTable(
  'booking_slots',
  {
    siteId: siteReference(),
    time: integer('time').notNull(),
    bookingId: text('booking_id')
      .notNull()
      .references(() => bookings.id, { onDelete: 'cascade' }),
  },
  (table) => [
    primaryKey({ columns: [table.siteId, table.time] }),
    index('booking_slots_booking_idx').on(table.bookingId),
    check('booking_slots_time_check', sql`${table.time} % ${sql.raw(String(CELL_MS))} = 0`),
  ],
);
