import { publishedBookingConfig } from '@marea/apps-kit';
import { bookingStore, openSiteScope } from '@marea/db';
import {
  bookingBusyQuerySchema,
  bookingVersion,
  dayNumber,
  instantOfLocal,
  LIMITS,
  localDay,
  weekdayOf,
} from '@marea/schema';
import { refuse } from './public-response.server.ts';
import {
  answerVisitor,
  readPublishedJson,
  type PublishedDeps,
  type Visitor,
} from './public-visitor.server.ts';
import { createBrake, type Brake } from './statistics-brake.server.ts';
import { ipOf, sourceOf } from './visitor-source.server.ts';

const busyBrake = createBrake();

export interface BusyDeps extends PublishedDeps {
  brake?: Brake;
}

const answerBusy = (busy: number[]) =>
  Response.json({ busy }, { headers: { 'cache-control': 'no-store' } });

function queryOf(request: Request) {
  const params = new URL(request.url).searchParams;
  const entries = [...params.entries()];
  if (new Set(entries.map(([key]) => key)).size !== entries.length) return undefined;
  const parsed = bookingBusyQuerySchema.safeParse(Object.fromEntries(entries));
  return parsed.success ? parsed.data : undefined;
}

async function read(request: Request, visitor: Visitor, deps: BusyDeps): Promise<Response> {
  const query = queryOf(request);
  if (!query) return refuse(400, 'request.invalid');
  const now = deps.now();
  const brake = deps.brake ?? busyBrake;
  if (!brake.allow(visitor.siteId, sourceOf(ipOf(request)), now)) {
    return refuse(429, 'request.rate_limited');
  }
  const config = publishedBookingConfig(await readPublishedJson(deps, visitor.siteId));
  if (!config) return refuse(409, 'booking.unavailable');
  if (query.form !== bookingVersion(config)) return refuse(409, 'booking.stale');
  const today = dayNumber(localDay(config.timeZone, now));
  const day = dayNumber(query.day);
  if (today === undefined || day === undefined) return refuse(400, 'request.invalid');
  if (day < today || day > today + LIMITS.bookingWindowDays) return refuse(400, 'request.invalid');
  if (!config.days.includes(weekdayOf(day))) return answerBusy([]);
  const store = bookingStore(openSiteScope({ d1: deps.env.DB, now: deps.now }));
  return answerBusy(
    await store.busyCells(
      visitor.siteId,
      instantOfLocal(config.timeZone, day, 0),
      instantOfLocal(config.timeZone, day + 1, 0),
      now,
    ),
  );
}

export const readBusy = (request: Request, deps: BusyDeps): Promise<Response> =>
  answerVisitor(request, deps, (visitor) => read(request, visitor, deps));
