import {
  BOOKING_ACTIONS,
  bookingAction,
  bookingExpired,
  judgeBookingAction,
  publishedBookingZone,
  type BookingVerdict,
} from '@marea/apps-kit';
import {
  bookingStore,
  listBookingsOfDay,
  listPendingBookings,
  readPanelBooking,
  type PanelBooking,
} from '@marea/db';
import type { ErrorCode } from '@marea/i18n';
import { dayNumber, dayOfNumber, instantOfLocal, localDay } from '@marea/schema';
import { z } from 'zod';
import { refused } from './module-action.server.ts';
import { moduleStaysOpen, openPanel, scopeOf } from './panel.server.ts';

const FIRST_YEAR = 2020;

const LAST_YEAR = 2100;

export const dayParam = z.string().refine((value) => {
  const year = Number(value.slice(0, 4));
  return dayNumber(value) !== undefined && year >= FIRST_YEAR && year <= LAST_YEAR;
});

const withinRange = (day: string) => (dayParam.safeParse(day).success ? day : undefined);

const notFound = () => new Response(null, { status: 404 });

const viewOf = (now: number) => (booking: PanelBooking) => ({
  ...booking,
  expired: bookingExpired(booking, now),
  startPassed: booking.start <= now,
});

const listView = (now: number, list: { bookings: PanelBooking[]; more: boolean }) => ({
  bookings: list.bookings.map(viewOf(now)),
  more: list.more,
});

export async function panelBooking(
  userId: string,
  rawSiteId: string | undefined,
  rawDay: string | null,
  now = Date.now(),
) {
  const { panel, published } = await openPanel(userId, rawSiteId, 'booking');
  const known = publishedBookingZone(published);
  const zone = known ?? 'UTC';
  const today = localDay(zone, now);
  const asked = dayParam.safeParse(rawDay).data;
  const day = asked ?? today;
  const number = dayNumber(day) ?? 0;
  const scope = scopeOf();
  const [pending, schedule] = await Promise.all([
    listPendingBookings(scope, panel.siteId, now),
    listBookingsOfDay(scope, panel.siteId, {
      from: instantOfLocal(zone, number, 0),
      to: instantOfLocal(zone, number + 1, 0),
    }),
  ]);
  return {
    ...panel,
    zone,
    zoneKnown: known !== undefined,
    now,
    today,
    day,
    previous: withinRange(dayOfNumber(number - 1)),
    next: withinRange(dayOfNumber(number + 1)),
    pending: listView(now, pending),
    schedule: listView(now, schedule),
  };
}

const REFUSALS = {
  changed: 'booking.changed',
  expired: 'booking.expired',
  start_passed: 'booking.start_passed',
} as const satisfies Record<Exclude<BookingVerdict, 'go' | 'same'>, ErrorCode>;

export async function runBookingAction(
  userId: string,
  rawSiteId: string | undefined,
  input: unknown,
  now = Date.now(),
) {
  const { panel } = await openPanel(userId, rawSiteId, 'booking');
  const parsed = bookingAction.safeParse(input);
  if (!parsed.success) return refused('request.invalid');
  const { action, bookingId } = parsed.data;
  const scope = scopeOf();
  const current = await readPanelBooking(scope, panel.siteId, bookingId);
  if (current === undefined) throw notFound();
  const verdict = judgeBookingAction(action, current, now);
  const stays = async () =>
    ({ ok: true, open: await moduleStaysOpen(userId, rawSiteId, 'booking') }) as const;
  if (verdict === 'same') return stays();
  if (verdict !== 'go') return refused(REFUSALS[verdict]);
  const moved = await bookingStore(scope).move(
    panel.siteId,
    current.id,
    BOOKING_ACTIONS[action].to,
    'owner',
    now,
  );
  if (moved === 'not_found') throw notFound();
  return moved === 'refused' ? refused('booking.changed') : stays();
}
