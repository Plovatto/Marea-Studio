import { BOOKING_STATUSES, LIMITS, type BookingStatus } from '@marea/schema';
import { and, asc, eq, gt, gte, lt, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { SiteScope } from '../context.ts';
import { siteIdSchema } from '../ids.ts';
import { bookings } from '../schema/index.ts';
import { countUpTo } from './count-up-to.ts';

const HOUR_MS = 60 * 60 * 1000;

const DAY_MS = 24 * HOUR_MS;

const PENDING_LOOKBACK_MS = 72 * HOUR_MS;

const statusSchema = z.enum(BOOKING_STATUSES);

const pendingCut = (now: number) => now - LIMITS.bookingPendingHours * HOUR_MS;

const panelColumns = {
  id: bookings.id,
  serviceName: bookings.serviceName,
  minutes: bookings.minutes,
  start: bookings.startAt,
  status: bookings.status,
  name: bookings.name,
  phone: bookings.phone,
  email: bookings.email,
  createdAt: bookings.createdAt,
};

export interface PanelBooking {
  id: string;
  serviceName: string;
  minutes: number;
  start: number;
  status: BookingStatus;
  name: string;
  phone: string;
  email: string;
  createdAt: number;
}

const rangeSchema = z
  .strictObject({ from: z.int().nonnegative(), to: z.int().nonnegative() })
  .refine(({ from, to }) => to > from);

const countsSchema = z.strictObject({ pending: z.int(), upcoming: z.int() });

const readable = (row: Omit<PanelBooking, 'status'> & { status: string }): PanelBooking => ({
  ...row,
  status: statusSchema.parse(row.status),
});

function withMore(rows: PanelBooking[]) {
  const size = LIMITS.bookingPageSize;
  const chronological = rows
    .slice(0, size)
    .sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
  return { bookings: chronological, more: rows.length > size };
}

const activeFirst = sql`case when ${bookings.status} in ('pending', 'confirmed') then 0 else 1 end`;

export async function listBookingsOfDay(
  scope: SiteScope,
  siteId: string,
  range: z.input<typeof rangeSchema>,
) {
  const site = siteIdSchema.parse(siteId);
  const { from, to } = rangeSchema.parse(range);
  const rows = await scope.db
    .select(panelColumns)
    .from(bookings)
    .where(and(eq(bookings.siteId, site), gte(bookings.startAt, from), lt(bookings.startAt, to)))
    .orderBy(activeFirst, asc(bookings.startAt), asc(bookings.id))
    .limit(LIMITS.bookingPageSize + 1);
  return withMore(rows.map(readable));
}

export async function listPendingBookings(scope: SiteScope, siteId: string, now: number) {
  const site = siteIdSchema.parse(siteId);
  const since = z.int().nonnegative().parse(now) - PENDING_LOOKBACK_MS;
  const rows = await scope.db
    .select(panelColumns)
    .from(bookings)
    .where(
      and(eq(bookings.siteId, site), eq(bookings.status, 'pending'), gte(bookings.startAt, since)),
    )
    .orderBy(asc(bookings.startAt), asc(bookings.id))
    .limit(LIMITS.bookingPageSize + 1);
  return withMore(rows.map(readable));
}

export async function readPanelBooking(scope: SiteScope, siteId: string, bookingId: string) {
  const site = siteIdSchema.parse(siteId);
  const id = siteIdSchema.parse(bookingId);
  const row = await scope.db
    .select(panelColumns)
    .from(bookings)
    .where(and(eq(bookings.siteId, site), eq(bookings.id, id)))
    .get();
  return row === undefined ? undefined : readable(row);
}

export async function countBookings(scope: SiteScope, siteId: string, now: number, cap?: number) {
  const site = siteIdSchema.parse(siteId);
  const until = lt(bookings.startAt, now + (LIMITS.bookingWindowDays + 1) * DAY_MS);
  const [pending, upcoming] = await Promise.all([
    countUpTo(
      scope,
      bookings,
      and(
        eq(bookings.siteId, site),
        eq(bookings.status, 'pending'),
        gte(bookings.startAt, now - PENDING_LOOKBACK_MS),
        until,
        gt(bookings.createdAt, pendingCut(now)),
      ),
      cap,
    ),
    countUpTo(
      scope,
      bookings,
      and(
        eq(bookings.siteId, site),
        eq(bookings.status, 'confirmed'),
        gte(bookings.startAt, now),
        until,
      ),
      cap,
    ),
  ]);
  return countsSchema.parse({ pending, upcoming });
}

export async function hasBookings(scope: SiteScope, siteId: string) {
  const row = await scope.db
    .select({ id: bookings.id })
    .from(bookings)
    .where(eq(bookings.siteId, siteIdSchema.parse(siteId)))
    .limit(1)
    .get();
  return row !== undefined;
}
