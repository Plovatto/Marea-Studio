import { publishedBookingConfig } from '@marea/apps-kit';
import { bookingStore, openSiteScope, uuidv7 } from '@marea/db';
import {
  bookingCells,
  bookingGuestSchema,
  bookingRequestSchema,
  bookingVersion,
  checkBooking,
  initialBookingStatus,
  type BookingCreateResult,
  type BookingFirst,
  type BookingStatus,
  LIMITS,
} from '@marea/schema';
import { canonicalPhone } from '@marea/schema/booking-phone';
import { refuse } from './public-response.server.ts';
import {
  admitReady,
  answerVisitor,
  FORM_LIMITS,
  readPublishedJson,
  type PublishedDeps,
  type Visitor,
} from './public-visitor.server.ts';

const MAX_BODY_BYTES = 8192;

const RULES = {
  scope: 'booking',
  schema: bookingRequestSchema,
  tokenOf: (input: { turnstile: string }) => input.turnstile,
  maxBodyBytes: MAX_BODY_BYTES,
  perIpPerHour: LIMITS.bookingPerIpPerHour,
  perSitePerDay: FORM_LIMITS.perSitePerDay,
  perIpPerDay: LIMITS.bookingPerIpPerDay,
  product: FORM_LIMITS.product,
};

const answered = (status: 'pending' | 'confirmed', serviceName: string, http: number) =>
  Response.json(
    { ok: true, status, serviceName },
    { status: http, headers: { 'cache-control': 'no-store' } },
  );

const isHeld = (status: BookingStatus): status is 'pending' | 'confirmed' =>
  status === 'pending' || status === 'confirmed';

interface Asked {
  serviceId: string;
  start: number;
}

function repeated({ status, serviceId, serviceName, start }: BookingFirst, asked: Asked) {
  if (serviceId !== asked.serviceId || start !== asked.start) return refuse(409, 'booking.stale');
  return isHeld(status) ? answered(status, serviceName, 200) : refuse(409, 'booking.taken');
}

function answerCreate(
  result: BookingCreateResult,
  made: { status: 'pending' | 'confirmed'; serviceName: string },
  asked: Asked,
) {
  if (result.outcome === 'created') return answered(made.status, made.serviceName, 201);
  if (result.outcome === 'duplicate') return repeated(result.first, asked);
  if (result.outcome === 'guest_limit') return refuse(429, 'request.rate_limited');
  return refuse(409, result.outcome === 'full' ? 'booking.full' : 'booking.taken');
}

async function receive(request: Request, visitor: Visitor, deps: PublishedDeps): Promise<Response> {
  const store = bookingStore(openSiteScope({ d1: deps.env.DB, now: deps.now }));
  const admitted = await admitReady(request, visitor, deps, RULES, async (input) => {
    const first = await store.byRequest(visitor.siteId, input.requestId);
    if (first !== undefined) return repeated(first, input);
    const config = publishedBookingConfig(await readPublishedJson(deps, visitor.siteId));
    if (!config) return refuse(409, 'booking.unavailable');
    if (input.form !== bookingVersion(config)) return refuse(409, 'booking.stale');
    const guest = bookingGuestSchema.safeParse({
      name: input.name,
      phone: canonicalPhone(input.phoneCountry, input.phone),
      email: input.email,
    });
    const service = config.services.find((candidate) => candidate.id === input.serviceId);
    if (!guest.success || !service) return refuse(400, 'request.invalid');
    const refusal = checkBooking(config, service.id, input.start, deps.now(), []);
    if (refusal !== undefined) return refuse(409, 'booking.not_offered');
    return { config, guest: guest.data, service };
  });
  if (admitted instanceof Response) return admitted;
  const { input, now, ready } = admitted;
  const { config, guest, service } = ready;
  const status = initialBookingStatus(config.confirm);
  const result = await store.create(
    visitor.siteId,
    {
      id: uuidv7(now),
      requestId: input.requestId,
      serviceId: service.id,
      serviceName: service.name,
      minutes: service.minutes,
      start: input.start,
      status,
      ...guest,
      createdAt: now,
    },
    bookingCells(input.start, service.minutes),
  );
  return answerCreate(result, { status, serviceName: service.name }, input);
}

export const sendBooking = (request: Request, deps: PublishedDeps): Promise<Response> =>
  answerVisitor(request, deps, (visitor) => receive(request, visitor, deps));
