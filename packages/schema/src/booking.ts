import { z } from 'zod';
import {
  BOOKING_DAY_MINUTES,
  BOOKING_MINUTE_MS,
  bookingCells,
  dayNumber,
  dayOfNumber,
  instantOfLocal,
  isOnCell,
  localDay,
  weekdayOf,
} from './booking-times.ts';
import { contactRequest } from './contact-message.ts';
import { id, line, uniqueIds } from './fields.ts';
import { LIMITS } from './limits.ts';
import { isPhone } from './location.ts';
import { consentVersion, formVersion, newsletterEmail } from './newsletter.ts';
import { price } from './section.ts';
import { phoneDigits, whatsappChatLink } from './whatsapp.ts';

const HOUR_MS = 3_600_000;

const LAST_INSTANT = 4_102_444_800_000;

const BUSY_PER_DAY = 100;

const LAST_WEEKDAY = 6;

const RAW_FACTOR = 2;

export const BOOKING_PATH = '/api/agenda/reservar';

export const BOOKING_BUSY_PATH = '/api/agenda/ocupados';

export const BOOKING_MINUTES = [15, 30, 45, 60, 90, 120] as const;

export const BOOKING_STEPS = [15, 30, 60] as const;

export const BOOKING_CONFIRM = ['auto', 'approval'] as const;

export type BookingConfirm = (typeof BOOKING_CONFIRM)[number];

export const BOOKING_TIME_ZONES = [
  'UTC',
  'America/Sao_Paulo',
  'America/Manaus',
  'America/Belem',
  'America/Fortaleza',
  'America/Recife',
  'America/Bahia',
  'America/Cuiaba',
  'America/Campo_Grande',
  'America/Rio_Branco',
  'America/Noronha',
  'America/Argentina/Buenos_Aires',
  'America/Santiago',
  'America/Montevideo',
  'America/Asuncion',
  'America/La_Paz',
  'America/Bogota',
  'America/Lima',
  'America/Caracas',
  'America/Guayaquil',
  'America/Mexico_City',
  'America/Cancun',
  'America/Panama',
  'America/Costa_Rica',
  'America/Guatemala',
  'America/Havana',
  'America/Santo_Domingo',
  'America/Puerto_Rico',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Phoenix',
  'America/Los_Angeles',
  'America/Anchorage',
  'Pacific/Honolulu',
  'America/Toronto',
  'America/Vancouver',
  'America/Halifax',
  'America/St_Johns',
  'Atlantic/Azores',
  'Europe/Lisbon',
  'Europe/London',
  'Europe/Dublin',
  'Europe/Madrid',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Rome',
  'Europe/Amsterdam',
  'Europe/Brussels',
  'Europe/Zurich',
  'Europe/Vienna',
  'Europe/Warsaw',
  'Europe/Prague',
  'Europe/Stockholm',
  'Europe/Athens',
  'Europe/Helsinki',
  'Europe/Bucharest',
  'Europe/Istanbul',
  'Europe/Moscow',
  'Africa/Lagos',
  'Africa/Cairo',
  'Africa/Johannesburg',
  'Africa/Nairobi',
  'Asia/Jerusalem',
  'Asia/Riyadh',
  'Asia/Dubai',
  'Asia/Tehran',
  'Asia/Karachi',
  'Asia/Kolkata',
  'Asia/Kathmandu',
  'Asia/Dhaka',
  'Asia/Bangkok',
  'Asia/Jakarta',
  'Asia/Singapore',
  'Asia/Hong_Kong',
  'Asia/Shanghai',
  'Asia/Taipei',
  'Asia/Manila',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Australia/Perth',
  'Australia/Adelaide',
  'Australia/Brisbane',
  'Australia/Sydney',
  'Pacific/Auckland',
] as const;

export type BookingTimeZone = (typeof BOOKING_TIME_ZONES)[number];

const BRAZIL_ZONES: readonly BookingTimeZone[] = BOOKING_TIME_ZONES.filter((zone) =>
  [
    'America/Sao_Paulo',
    'America/Manaus',
    'America/Belem',
    'America/Fortaleza',
    'America/Recife',
    'America/Bahia',
    'America/Cuiaba',
    'America/Campo_Grande',
    'America/Rio_Branco',
    'America/Noronha',
  ].includes(zone),
);

const BRAZIL_LOCAL_NUMBER = /^[1-9]\d{9,10}$/u;

export function guestChatLink(
  typed: string,
  zone: BookingTimeZone | undefined,
  message = '',
): string | undefined {
  const text = typed.trim();
  const digits = phoneDigits(text);
  if (text.startsWith('+')) return whatsappChatLink(digits, message);
  if (text.startsWith('00')) return whatsappChatLink(digits.slice(2), message);
  const brazilian = zone !== undefined && BRAZIL_ZONES.includes(zone);
  if (brazilian && BRAZIL_LOCAL_NUMBER.test(digits))
    return whatsappChatLink(`55${digits}`, message);
  return undefined;
}

export const BOOKING_STATUSES = [
  'pending',
  'confirmed',
  'declined',
  'canceled',
  'expired',
] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const BOOKING_HOLDING = ['pending', 'confirmed'] as const satisfies readonly BookingStatus[];

export const BOOKING_MOVES = {
  owner: ['pending>confirmed', 'pending>declined', 'pending>canceled', 'confirmed>canceled'],
  system: ['pending>expired'],
} as const satisfies Record<string, readonly `${BookingStatus}>${BookingStatus}`[]>;

export type BookingMover = keyof typeof BOOKING_MOVES;

export type BookingMoveOutcome = 'move' | 'same' | 'refused';

export function bookingMove(
  from: BookingStatus,
  to: BookingStatus,
  by: BookingMover,
): BookingMoveOutcome {
  if (from === to) return by === 'owner' ? 'same' : 'refused';
  const allowed: readonly string[] = BOOKING_MOVES[by];
  return allowed.includes(`${from}>${to}`) ? 'move' : 'refused';
}

export const holdsTime = (status: BookingStatus): boolean =>
  BOOKING_HOLDING.some((holding) => holding === status);

export const initialBookingStatus = (confirm: BookingConfirm): 'pending' | 'confirmed' =>
  confirm === 'auto' ? 'confirmed' : 'pending';

export const pendingExpired = (createdAt: number, now: number): boolean =>
  now - createdAt >= LIMITS.bookingPendingHours * HOUR_MS;

const minuteOfDay = z
  .int()
  .min(0)
  .max(BOOKING_DAY_MINUTES)
  .refine((value) => value % LIMITS.bookingCellMinutes === 0, 'is not on a quarter of an hour');

const bookingService = z.strictObject({
  id,
  name: line(1, LIMITS.bookingServiceName),
  minutes: z.literal(BOOKING_MINUTES),
  price,
});

const weekdays = z
  .array(z.int().min(0).max(LAST_WEEKDAY))
  .min(1)
  .max(LAST_WEEKDAY + 1)
  .refine(
    (days) => days.every((day, index) => index === 0 || day > (days[index - 1] ?? day)),
    'is not in ascending order without repeats',
  );

export const bookingConfig = z
  .strictObject({
    sectionId: id,
    services: z
      .array(bookingService)
      .min(1)
      .max(LIMITS.bookingServices)
      .refine(uniqueIds, 'repeats a service id')
      .meta({ minItems: 1, maxItems: LIMITS.bookingServices }),
    days: weekdays,
    opens: minuteOfDay,
    closes: minuteOfDay,
    step: z.literal(BOOKING_STEPS),
    timeZone: z.enum(BOOKING_TIME_ZONES),
    confirm: z.enum(BOOKING_CONFIRM),
    ownerSaved: z.boolean().default(false),
  })
  .refine((config) => config.closes > config.opens, {
    path: ['closes'],
    error: 'must be after opening',
  })
  .refine(
    (config) => config.services.every((service) => service.minutes <= config.closes - config.opens),
    { path: ['services'], error: 'has a service longer than the opening hours' },
  );

export type BookingConfig = z.infer<typeof bookingConfig>;

export type BookingService = BookingConfig['services'][number];

const withoutNames = (config: BookingConfig): BookingConfig => ({
  ...config,
  services: config.services.map(({ id: serviceId, minutes, price: cost }) => ({
    id: serviceId,
    name: '',
    minutes,
    price: cost,
  })),
});

export const bookingVersion = (config: BookingConfig): string =>
  consentVersion(JSON.stringify(withoutNames(config)));

export interface FreeTimesInput {
  config: BookingConfig;
  serviceId: string;
  day: string;
  now: number;
  busy: readonly number[];
}

export function freeStarts({ config, serviceId, day, now, busy }: Readonly<FreeTimesInput>) {
  const service = config.services.find((candidate) => candidate.id === serviceId);
  const number = dayNumber(day);
  if (!service || number === undefined) return [];
  const today = dayNumber(localDay(config.timeZone, now));
  if (today === undefined) return [];
  const ahead = number - today;
  if (ahead < 0 || ahead > LIMITS.bookingWindowDays) return [];
  if (!config.days.includes(weekdayOf(number))) return [];
  const open = instantOfLocal(config.timeZone, number, config.opens);
  const close = instantOfLocal(config.timeZone, number, config.closes);
  const earliest = now + LIMITS.bookingNoticeMinutes * BOOKING_MINUTE_MS;
  const taken = new Set(busy);
  const length = service.minutes * BOOKING_MINUTE_MS;
  const starts: number[] = [];
  for (let start = open; start + length <= close; start += config.step * BOOKING_MINUTE_MS) {
    if (
      start >= earliest &&
      bookingCells(start, service.minutes).every((cell) => !taken.has(cell))
    ) {
      starts.push(start);
    }
  }
  return starts;
}

export function bookableDays(config: BookingConfig, now: number): string[] {
  const today = dayNumber(localDay(config.timeZone, now));
  if (today === undefined) return [];
  return Array.from({ length: LIMITS.bookingWindowDays + 1 }, (_, ahead) => today + ahead)
    .filter((number) => config.days.includes(weekdayOf(number)))
    .map(dayOfNumber);
}

export const bookingDayOf = (config: BookingConfig, start: number): string =>
  localDay(config.timeZone, start);

export type BookingRefusal = 'service_gone' | 'not_offered' | 'taken';

export function checkBooking(
  config: BookingConfig,
  serviceId: string,
  start: number,
  now: number,
  busy: readonly number[],
): BookingRefusal | undefined {
  const service = config.services.find((candidate) => candidate.id === serviceId);
  if (!service) return 'service_gone';
  const input = { config, serviceId, day: bookingDayOf(config, start), now };
  if (freeStarts({ ...input, busy: [] }).includes(start)) {
    return freeStarts({ ...input, busy }).includes(start) ? undefined : 'taken';
  }
  return 'not_offered';
}

export const BOOKING_ERRORS = [
  'request.invalid',
  'captcha.failed',
  'request.rate_limited',
  'request.forbidden',
  'booking.unavailable',
  'booking.stale',
  'booking.taken',
  'booking.not_offered',
  'booking.full',
  'error.unexpected',
] as const;

export type BookingError = (typeof BOOKING_ERRORS)[number];

export const bookingAnswer = z.union([
  z.object({
    ok: z.literal(true),
    status: z.enum(['pending', 'confirmed']),
    serviceName: line(1, LIMITS.bookingServiceName),
  }),
  z.object({ error: z.enum(BOOKING_ERRORS) }),
]);

export const bookingBusyAnswer = z.strictObject({
  busy: z.array(z.int().positive().max(LAST_INSTANT).refine(isOnCell)).max(BUSY_PER_DAY),
});

export const bookingBusyReply = z.union([
  bookingBusyAnswer,
  z.strictObject({ error: z.enum(BOOKING_ERRORS) }),
]);

export const bookingRequest = z.strictObject({
  requestId: contactRequest.shape.requestId,
  form: formVersion,
  serviceId: id,
  start: z.int().positive().max(LAST_INSTANT).refine(isOnCell, 'is not on a quarter of an hour'),
  name: z.string().max(LIMITS.bookingName * RAW_FACTOR),
  phone: z.string().max(LIMITS.bookingPhoneInput),
  email: z.string().max(LIMITS.newsletterEmailInput),
  turnstile: contactRequest.shape.turnstile,
});

export const bookingBusyQuery = z.strictObject({
  form: formVersion,
  day: z.string().refine((day) => dayNumber(day) !== undefined, 'is not a calendar day'),
});

const phoneOrEmpty = z
  .string()
  .trim()
  .refine((value) => isPhone(value) && value.length <= LIMITS.bookingPhoneInput);

const emailOrEmpty = z.union([z.literal(''), newsletterEmail]);

export const bookingGuest = z
  .strictObject({
    name: line(1, LIMITS.bookingName),
    phone: phoneOrEmpty,
    email: z.string().trim().pipe(emailOrEmpty),
  })
  .refine((guest) => guest.phone !== '' || guest.email !== '', {
    path: ['phone'],
    error: 'needs a phone or an e-mail',
  });

export type BookingGuest = z.infer<typeof bookingGuest>;

export interface BookingRecord {
  id: string;
  requestId: string;
  serviceId: string;
  serviceName: string;
  minutes: number;
  start: number;
  status: BookingStatus;
  name: string;
  phone: string;
  email: string;
  createdAt: number;
}

export interface BookingFirst {
  status: BookingStatus;
  serviceId: string;
  serviceName: string;
  start: number;
}

export type BookingCreateResult =
  | { outcome: 'created' | 'taken' | 'full' | 'guest_limit' }
  | { outcome: 'duplicate'; first: BookingFirst };

export type BookingMoveResult = 'moved' | 'same' | 'refused' | 'not_found';

export interface BookingStore {
  busyCells: (siteId: string, from: number, to: number, now: number) => Promise<number[]>;
  byRequest: (siteId: string, requestId: string) => Promise<BookingFirst | undefined>;
  create: (siteId: string, record: BookingRecord, cells: number[]) => Promise<BookingCreateResult>;
  move: (
    siteId: string,
    bookingId: string,
    to: BookingStatus,
    by: BookingMover,
    now: number,
  ) => Promise<BookingMoveResult>;
}
