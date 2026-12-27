import {
  BOOKING_MINUTES,
  BOOKING_STATUSES,
  bookingCells,
  bookingGuestSchema,
  bookingMove,
  idSchema,
  LIMITS,
  pendingExpired,
  phoneDigits,
  type BookingCreateResult,
  type BookingFirst,
  type BookingMover,
  type BookingMoveOutcome,
  type BookingMoveResult,
  type BookingRecord,
  type BookingStatus,
  type BookingStore,
} from '@marea/schema';
import { and, eq, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import { batch, type SiteScope } from '../context.ts';
import { startOfUtcDay, utcDay } from '../day.ts';
import { DbError, isMissingSite, isTakenSlot } from '../errors.ts';
import { siteIdSchema } from '../ids.ts';
import { bookings } from '../schema/index.ts';

const HOUR_MS = 60 * 60 * 1000;

const DAY_MS = 24 * HOUR_MS;

const MAX_PURGE_BATCH = 500;

const MAX_BUSY_RANGE_MS = 26 * HOUR_MS;

const statusSchema = z.enum(BOOKING_STATUSES);

const moverSchema = z.enum(['owner', 'system']);

const pendingCut = (now: number) => now - LIMITS.bookingPendingHours * HOUR_MS;

const holding = (now: number) =>
  sql`(status = 'confirmed' or (status = 'pending' and created_at > ${pendingCut(now)}))`;

const recordSchema = z.strictObject({
  id: siteIdSchema,
  requestId: z.string().min(16).max(64),
  serviceId: idSchema,
  serviceName: z.string().min(1).max(LIMITS.bookingServiceName),
  minutes: z.literal(BOOKING_MINUTES),
  start: z.int().positive(),
  status: z.enum(['pending', 'confirmed']),
  name: z.string(),
  phone: z.string(),
  email: z.string(),
  createdAt: z.int().positive(),
});

const busyRangeSchema = z
  .strictObject({ from: z.int().nonnegative(), to: z.int().nonnegative(), now: z.int() })
  .refine(({ from, to }) => to > from && to - from <= MAX_BUSY_RANGE_MS);

const firstSchema = z.strictObject({
  status: statusSchema,
  serviceId: z.string(),
  serviceName: z.string(),
  start: z.int(),
});

const spentSchema = z.strictObject({ count: z.int() });

const busyRowSchema = z.array(z.strictObject({ time: z.int() }));

async function readFirst(
  scope: SiteScope,
  where: SQL | undefined,
): Promise<BookingFirst | undefined> {
  const row = await scope.db
    .select({
      status: bookings.status,
      serviceId: bookings.serviceId,
      serviceName: bookings.serviceName,
      start: bookings.startAt,
    })
    .from(bookings)
    .where(where)
    .get();
  return row === undefined ? undefined : { ...row, status: statusSchema.parse(row.status) };
}

const firstOfRequest = (scope: SiteScope, site: string, requestId: string) =>
  readFirst(scope, and(eq(bookings.siteId, site), eq(bookings.requestId, requestId)));

const statusOfBooking = async (scope: SiteScope, site: string, id: string) =>
  (await readFirst(scope, and(eq(bookings.siteId, site), eq(bookings.id, id))))?.status;

async function busyCells(scope: SiteScope, siteId: string, range: z.input<typeof busyRangeSchema>) {
  const site = siteIdSchema.parse(siteId);
  const { from, to, now } = busyRangeSchema.parse(range);
  const [read] = await batch(scope, [
    sql`select s.time as time from booking_slots s
      join bookings b on b.id = s.booking_id and b.site_id = s.site_id
      where s.site_id = ${site} and s.time >= ${from} and s.time < ${to}
        and (b.status = 'confirmed' or (b.status = 'pending' and b.created_at > ${pendingCut(now)}))
      order by s.time`,
  ]);
  return busyRowSchema.parse(read?.results ?? []).map((row) => row.time);
}

async function createBooking(
  scope: SiteScope,
  siteId: string,
  input: BookingRecord,
  cells: number[],
): Promise<BookingCreateResult> {
  const site = siteIdSchema.parse(siteId);
  const record = recordSchema.parse(input);
  const guest = bookingGuestSchema.parse({
    name: record.name,
    phone: record.phone,
    email: record.email,
  });
  const expected = bookingCells(record.start, record.minutes);
  if (cells.length !== expected.length || cells.some((cell, index) => cell !== expected[index])) {
    throw new RangeError('cells do not match the start and the length');
  }
  const now = record.createdAt;
  const key = `booking:cap:${site}:${utcDay(now)}`;
  const sameRequest = sql`exists (select 1 from bookings where site_id = ${site} and request_id = ${record.requestId})`;
  const freeOverdue = sql`delete from booking_slots
    where site_id = ${site} and time in (${sql.join(
      cells.map((cell) => sql`${cell}`),
      sql`, `,
    )})
      and booking_id in (
        select id from bookings where site_id = ${site} and status = 'pending' and created_at <= ${pendingCut(now)}
      )`;
  const digits = phoneDigits(guest.phone);
  const sameGuest = [
    ...(digits === '' ? [] : [sql`phone_digits = ${digits} and phone_digits <> ''`]),
    ...(guest.email === '' ? [] : [sql`email = ${guest.email} and email <> ''`]),
  ].map(
    (match) => sql`select id from bookings
      where site_id = ${site} and start_at > ${now} and ${holding(now)} and ${match}`,
  );
  const guests = sql.join(sameGuest, sql` union `);
  const guestOpen =
    sameGuest.length === 0
      ? sql`1`
      : sql`(select count(*) from (${guests})) < ${LIMITS.bookingLivePerGuest}`;
  const spend = sql`insert into auth_limits (key, count, expires_at)
    select ${key}, 1, ${startOfUtcDay(now) + DAY_MS} where not (${sameRequest}) and ${guestOpen}
    on conflict (key) do update set count = count + 1 where count < ${LIMITS.bookingPerSitePerDay}`;
  const insert = sql`insert into bookings
      (id, site_id, request_id, service_id, service_name, minutes, start_at, status, name, phone, email, created_at, updated_at)
    select ${record.id}, ${site}, ${record.requestId}, ${record.serviceId}, ${record.serviceName}, ${record.minutes}, ${record.start}, ${record.status}, ${guest.name}, ${guest.phone}, ${guest.email}, ${now}, ${now}
    where changes() > 0`;
  const holds = cells.map(
    (cell) => sql`insert into booking_slots (site_id, time, booking_id)
      select ${site}, ${cell}, ${record.id} where exists (select 1 from bookings where id = ${record.id})`,
  );
  const present = sql`select status, service_id as serviceId, service_name as serviceName, start_at as start from bookings where site_id = ${site} and request_id = ${record.requestId}`;
  try {
    const results = await batch(scope, [freeOverdue, spend, insert, ...holds, present]);
    const written = results[2]?.meta.changes ?? 0;
    if (written > 0) return { outcome: 'created' };
    const first = z.array(firstSchema).parse(results.at(-1)?.results ?? [])[0];
    if (first) return { outcome: 'duplicate', first };
    const [read] = await batch(scope, [sql`select count from auth_limits where key = ${key}`]);
    const spentToday = z.array(spentSchema).parse(read?.results ?? [])[0]?.count ?? 0;
    return { outcome: spentToday >= LIMITS.bookingPerSitePerDay ? 'full' : 'guest_limit' };
  } catch (error) {
    if (isMissingSite(error)) throw new DbError('NOT_FOUND');
    if (!isTakenSlot(error)) throw error;
    const first = await firstOfRequest(scope, site, record.requestId);
    return first === undefined ? { outcome: 'taken' } : { outcome: 'duplicate', first };
  }
}

function moveOutcome(
  from: BookingStatus,
  to: BookingStatus,
  by: BookingMover,
  overdue: boolean,
): BookingMoveOutcome {
  if (to === 'expired' && by === 'system' && from === 'pending') {
    return overdue ? 'move' : 'refused';
  }
  return bookingMove(overdue ? 'expired' : from, to, by);
}

function ageRuleOf(from: BookingStatus, to: BookingStatus, cut: number) {
  if (from !== 'pending') return sql``;
  return to === 'expired' ? sql`and created_at <= ${cut}` : sql`and created_at > ${cut}`;
}

function ownsCells(to: BookingStatus, id: string, minutes: number) {
  return to === 'confirmed'
    ? sql`and (select count(*) from booking_slots where booking_id = ${id}) = ${minutes / LIMITS.bookingCellMinutes}`
    : sql``;
}

async function moveBooking(
  scope: SiteScope,
  siteId: string,
  bookingId: string,
  to: BookingStatus,
  by: BookingMover,
  now: number,
): Promise<BookingMoveResult> {
  const site = siteIdSchema.parse(siteId);
  const id = siteIdSchema.parse(bookingId);
  const target = statusSchema.parse(to);
  const mover = moverSchema.parse(by);
  const row = await scope.db
    .select({ status: bookings.status, createdAt: bookings.createdAt, minutes: bookings.minutes })
    .from(bookings)
    .where(and(eq(bookings.siteId, site), eq(bookings.id, id)))
    .get();
  if (row === undefined) return 'not_found';
  const from = statusSchema.parse(row.status);
  const overdue = from === 'pending' && pendingExpired(row.createdAt, now);
  const outcome = moveOutcome(from, target, mover, overdue);
  if (outcome !== 'move') return outcome === 'same' ? 'same' : 'refused';
  const cut = pendingCut(now);
  const ageRule = ageRuleOf(from, target, cut);
  const [changed] = await batch(scope, [
    sql`update bookings set status = ${target}, updated_at = ${now}
      where site_id = ${site} and id = ${id} and status = ${from} ${ageRule} ${ownsCells(target, id, row.minutes)}`,
    sql`delete from booking_slots
      where site_id = ${site} and booking_id = ${id}
        and exists (select 1 from bookings where id = ${id} and status not in ('pending', 'confirmed'))`,
  ]);
  if ((changed?.meta.changes ?? 0) > 0) return 'moved';
  const current = await statusOfBooking(scope, site, id);
  return current === target ? 'same' : 'refused';
}

export const bookingStore = (scope: SiteScope): BookingStore => ({
  busyCells: (siteId, from, to, now) => busyCells(scope, siteId, { from, to, now }),
  byRequest: (siteId, requestId) =>
    firstOfRequest(scope, siteIdSchema.parse(siteId), z.string().min(16).max(64).parse(requestId)),
  create: (siteId, record, cells) => createBooking(scope, siteId, record, cells),
  move: (siteId, bookingId, to, by, now) => moveBooking(scope, siteId, bookingId, to, by, now),
});

const sizeSchema = z.int().min(1).max(MAX_PURGE_BATCH);

export async function expireBookings(
  d1: D1Database,
  input: { now: number; size: number },
): Promise<number> {
  const size = sizeSchema.parse(input.size);
  const waiting = sql`select id from bookings where status = 'pending' and created_at <= ${pendingCut(input.now)} order by created_at limit ${size}`;
  const [, expired] = await batch({ d1 }, [
    sql`delete from booking_slots where booking_id in (${waiting})`,
    sql`update bookings set status = 'expired', updated_at = ${input.now} where id in (${waiting})`,
  ]);
  return expired?.meta.changes ?? 0;
}

export async function purgeBookings(
  d1: D1Database,
  input: { now: number; size: number },
): Promise<number> {
  const size = sizeSchema.parse(input.size);
  const before = input.now - LIMITS.bookingRetentionDays * DAY_MS;
  const old = sql`select id from bookings where start_at < ${before} order by start_at limit ${size}`;
  const [, result] = await batch({ d1 }, [
    sql`delete from booking_slots where booking_id in (${old})`,
    sql`delete from bookings where id in (${old})`,
  ]);
  return result?.meta.changes ?? 0;
}
