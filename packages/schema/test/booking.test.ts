import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import {
  APP_SECTION_TYPES,
  bookableDays,
  BOOKING_ERRORS,
  BOOKING_MINUTES,
  BOOKING_MOVES,
  BOOKING_STATUSES,
  BOOKING_STEPS,
  BOOKING_TIME_ZONES,
  bookingAnswerSchema,
  bookingBusyAnswerSchema,
  bookingBusyQuerySchema,
  bookingCells,
  bookingConfigSchema,
  bookingGuestSchema,
  bookingMove,
  bookingRequestSchema,
  bookingVersion,
  checkBooking,
  collectFields,
  dayNumber,
  freeStarts,
  hasVisibleSection,
  holdsTime,
  initialBookingStatus,
  isPublishedSection,
  languagePage,
  LIMITS,
  pendingExpired,
  presetAnimation,
  sectionSchema,
  siteNeedsVisitorCheck,
  siteSchema,
  sourceHashOf,
  withoutDeadAppSections,
  type BookingConfig,
  type BookingStatus,
  type Site,
} from '../src/index.ts';
import { guestChatLink } from '../src/booking-zone-country.ts';

import { englishOf } from './translation-fixture.ts';

const HOST = 'bookingsec1';

const config = (patch: object = {}) => ({
  sectionId: HOST,
  services: [
    {
      id: 'service0001',
      name: 'Haircut',
      minutes: 60,
      price: { type: 'amount', amount_minor: 5000, currency: 'BRL' },
    },
  ],
  days: [1, 2, 3, 4, 5],
  opens: 540,
  closes: 720,
  step: 60,
  timeZone: 'America/Sao_Paulo',
  confirm: 'auto',
  ...patch,
});

const parsed = (patch: object = {}): BookingConfig => bookingConfigSchema.parse(config(patch));

const HOUR = 3_600_000;

const MINUTE = 60_000;

const at = (month: number, day: number, hour = 0, minute = 0, year = 2027) =>
  Date.UTC(year, month - 1, day, hour, minute);

const THURSDAY_NOON = at(2, 25, 12);

const FREE_DAY = '2027-03-01';

const faq = example.sections.find((entry) => entry.type === 'faq');

const section = (patch: object = {}) =>
  sectionSchema.parse({
    ...faq,
    id: HOST,
    type: 'booking',
    content: { title: 'Book a time', button: 'Book' },
    items: [],
    hide: {},
    offsets: {},
    animation: presetAnimation('booking', 'padrao'),
    free: [],
    ...patch,
  });

const withApp = (enabled = true, extra: object = {}, sections: object[] = [section()]): Site =>
  siteSchema.parse({
    ...example,
    sections: [...example.sections.filter((entry) => entry.type !== 'booking'), ...sections],
    apps: { booking: { enabled, config: config({ ownerSaved: true, ...extra }) } },
  });

describe('the booking configuration', () => {
  it('takes a complete configuration and keeps the shape closed', () => {
    expect(bookingConfigSchema.safeParse(config()).success).toBe(true);
    expect(bookingConfigSchema.safeParse(config({ extra: 1 })).success).toBe(false);
  });

  it('reads an agenda saved before the owner marker existed as not saved by the owner', () => {
    expect(parsed().ownerSaved).toBe(false);
    expect(parsed({ ownerSaved: true }).ownerSaved).toBe(true);
    expect(bookingConfigSchema.safeParse(config({ ownerSaved: 'yes' })).success).toBe(false);
    expect(bookingConfigSchema.safeParse(config({ ownerSaved: null })).success).toBe(false);
  });

  const service = (patch: object = {}) => ({
    id: 'service0002',
    name: 'Massage',
    minutes: 30,
    price: { type: 'on_request' },
    ...patch,
  });

  it.each([
    ['no service', { services: [] }],
    [
      'eleven services',
      {
        services: Array.from({ length: LIMITS.bookingServices + 1 }, (_, index) =>
          service({ id: `service${String(index).padStart(4, '0')}` }),
        ),
      },
    ],
    ['a repeated service id', { services: [service(), service()] }],
    ['a service of 20 minutes', { services: [service({ minutes: 20 })] }],
    ['a service of 150 minutes', { services: [service({ minutes: 150 })] }],
    ['an empty service name', { services: [service({ name: '   ' })] }],
    [
      'a service name above the limit',
      { services: [service({ name: 'a'.repeat(LIMITS.bookingServiceName + 1) })] },
    ],
    [
      'a negative price',
      { services: [service({ price: { type: 'amount', amount_minor: -1, currency: 'BRL' } })] },
    ],
    [
      'a price above the product limit',
      {
        services: [
          service({
            price: { type: 'amount', amount_minor: LIMITS.priceMinor + 1, currency: 'BRL' },
          }),
        ],
      },
    ],
    [
      'a price with an unknown currency',
      { services: [service({ price: { type: 'amount', amount_minor: 100, currency: 'JPY' } })] },
    ],
    ['a service with an unknown key', { services: [service({ extra: true })] }],
    ['no weekday', { days: [] }],
    ['weekdays out of order', { days: [3, 1] }],
    ['a repeated weekday', { days: [1, 1] }],
    ['a weekday 7', { days: [7] }],
    ['opening hours that end where they start', { opens: 540, closes: 540 }],
    ['closing before opening', { opens: 720, closes: 540 }],
    ['a time that is not on a quarter of an hour', { opens: 545 }],
    ['a negative opening time', { opens: -15 }],
    ['a closing time after midnight', { closes: 1455 }],
    ['a service longer than the opening hours', { opens: 540, closes: 570 }],
    ['a time every 20 minutes', { step: 20 }],
    ['a time zone off the list', { timeZone: 'Mars/Base' }],
    ['a time zone with a wrong case', { timeZone: 'america/sao_paulo' }],
    ['an unknown confirmation mode', { confirm: 'maybe' }],
    ['a missing section', { sectionId: undefined }],
  ])('refuses %s', (_label, patch) => {
    expect(bookingConfigSchema.safeParse(config(patch)).success).toBe(false);
  });

  it('accepts the edges of every closed set', () => {
    const services = BOOKING_MINUTES.map((minutes, index) => ({
      id: `service${String(index).padStart(4, '0')}`,
      name: 'a'.repeat(LIMITS.bookingServiceName),
      minutes,
      price: { type: 'amount', amount_minor: LIMITS.priceMinor, currency: 'EUR' },
    }));
    for (const step of BOOKING_STEPS) {
      for (const confirm of ['auto', 'approval']) {
        expect(
          bookingConfigSchema.safeParse(
            config({
              services,
              days: [0, 1, 2, 3, 4, 5, 6],
              opens: 0,
              closes: 1440,
              step,
              confirm,
            }),
          ).success,
        ).toBe(true);
      }
    }
    expect(
      bookingConfigSchema.safeParse(
        config({
          services: [service({ price: { type: 'amount', amount_minor: 0, currency: 'USD' } })],
        }),
      ).success,
    ).toBe(true);
  });

  it('keeps emoji and accents in the service name', () => {
    expect(
      parsed({ services: [service({ name: 'Massagem relaxante 💆' })] }).services[0]?.name,
    ).toBe('Massagem relaxante 💆');
  });

  it('lists each time zone once and every one of them works on this runtime', () => {
    expect(new Set(BOOKING_TIME_ZONES).size).toBe(BOOKING_TIME_ZONES.length);
    for (const timeZone of BOOKING_TIME_ZONES) {
      const parts = new Intl.DateTimeFormat('en-US', { timeZone }).resolvedOptions();
      expect(parts.timeZone).toBeTruthy();
    }
  });
});

describe('the version of the booking form', () => {
  it('is 16 hex characters, the same for the same configuration and different after a change', () => {
    const first = bookingVersion(parsed());
    expect(first).toMatch(/^[0-9a-f]{16}$/u);
    expect(bookingVersion(parsed())).toBe(first);
    expect(bookingVersion(parsed({ opens: 570 }))).not.toBe(first);
    expect(bookingVersion(parsed({ confirm: 'approval' }))).not.toBe(first);
    expect(
      bookingVersion(parsed({ services: [{ ...config().services[0], minutes: 45 }] })),
    ).not.toBe(first);
  });

  it('ignores the service names, so a translated page asks with the version of the source language', () => {
    const first = bookingVersion(parsed());

    expect(
      bookingVersion(parsed({ services: [{ ...config().services[0], name: 'Beard trim' }] })),
    ).toBe(first);
  });
});

describe('the states of a booking', () => {
  const owner: [BookingStatus, BookingStatus][] = BOOKING_MOVES.owner.map((move) => {
    const [from, to] = move.split('>');
    return [from as BookingStatus, to as BookingStatus];
  });

  it('lists the five states and the moves of the owner and of the system', () => {
    expect(BOOKING_STATUSES).toEqual(['pending', 'confirmed', 'declined', 'canceled', 'expired']);
    expect(BOOKING_MOVES.owner).toEqual([
      'pending>confirmed',
      'pending>declined',
      'pending>canceled',
      'confirmed>canceled',
    ]);
    expect(BOOKING_MOVES.system).toEqual(['pending>expired']);
  });

  it('lets the owner make exactly the listed moves and refuses every other pair', () => {
    for (const from of BOOKING_STATUSES) {
      for (const to of BOOKING_STATUSES) {
        const listed = owner.some(([a, b]) => a === from && b === to);
        const changed = listed ? 'move' : 'refused';
        const expected = from === to ? 'same' : changed;
        expect(bookingMove(from, to, 'owner')).toBe(expected);
      }
    }
  });

  it('lets only the system expire a pending booking', () => {
    for (const from of BOOKING_STATUSES) {
      for (const to of BOOKING_STATUSES) {
        const expected = from === 'pending' && to === 'expired' ? 'move' : 'refused';
        expect(bookingMove(from, to, 'system')).toBe(expected);
      }
    }
  });

  it('never moves a declined, canceled or expired booking again', () => {
    for (const from of ['declined', 'canceled', 'expired'] as const) {
      for (const to of BOOKING_STATUSES.filter((status) => status !== from)) {
        expect(bookingMove(from, to, 'owner')).toBe('refused');
        expect(bookingMove(from, to, 'system')).toBe('refused');
      }
    }
  });

  it('holds the time only while pending or confirmed', () => {
    expect(BOOKING_STATUSES.filter(holdsTime)).toEqual(['pending', 'confirmed']);
  });

  it('starts confirmed by itself or pending for approval', () => {
    expect(initialBookingStatus('auto')).toBe('confirmed');
    expect(initialBookingStatus('approval')).toBe('pending');
  });

  it('expires a pending booking exactly 48 hours after it was made', () => {
    const made = at(3, 1);
    expect(LIMITS.bookingPendingHours).toBe(48);
    expect(pendingExpired(made, made + 48 * HOUR - 1)).toBe(false);
    expect(pendingExpired(made, made + 48 * HOUR)).toBe(true);
  });
});

describe('the free times of a day', () => {
  const quarter = (hour: number, minute = 0) => at(3, 1, hour, minute);

  it('lists the start times inside the opening hours, in the time zone of the site', () => {
    const starts = freeStarts({
      config: parsed(),
      serviceId: 'service0001',
      day: FREE_DAY,
      now: THURSDAY_NOON,
      busy: [],
    });
    expect(starts).toEqual([quarter(12), quarter(13), quarter(14)]);
  });

  it('is empty on a weekday the site is closed', () => {
    const input = { config: parsed(), serviceId: 'service0001', now: THURSDAY_NOON, busy: [] };
    expect(freeStarts({ ...input, day: '2027-03-06' })).toEqual([]);
    expect(freeStarts({ ...input, day: '2027-03-07' })).toEqual([]);
  });

  it('keeps the last start so that the service ends at closing time', () => {
    const half = parsed({ opens: 540, closes: 630, step: 30 });
    const starts = freeStarts({
      config: half,
      serviceId: 'service0001',
      day: FREE_DAY,
      now: THURSDAY_NOON,
      busy: [],
    });
    expect(starts).toEqual([quarter(12), quarter(12, 30)]);
  });

  it('asks for two hours of notice, counted to the minute', () => {
    const input = { config: parsed(), serviceId: 'service0001', day: FREE_DAY, busy: [] };
    expect(LIMITS.bookingNoticeMinutes).toBe(120);
    expect(freeStarts({ ...input, now: at(3, 1, 10) })).toEqual([
      quarter(12),
      quarter(13),
      quarter(14),
    ]);
    expect(freeStarts({ ...input, now: at(3, 1, 10) + MINUTE })).toEqual([
      quarter(13),
      quarter(14),
    ]);
  });

  it('offers no time that has passed', () => {
    const starts = freeStarts({
      config: parsed(),
      serviceId: 'service0001',
      day: '2027-02-24',
      now: THURSDAY_NOON,
      busy: [],
    });
    expect(starts).toEqual([]);
  });

  it('looks 60 days ahead and no further', () => {
    const input = { config: parsed(), serviceId: 'service0001', now: THURSDAY_NOON, busy: [] };
    expect(LIMITS.bookingWindowDays).toBe(60);
    expect(freeStarts({ ...input, day: '2027-04-26' }).length).toBeGreaterThan(0);
    expect(freeStarts({ ...input, day: '2027-04-27' })).toEqual([]);
  });

  it('hides a start that touches a taken quarter of an hour, whatever the length of the service', () => {
    const wide = parsed({
      opens: 540,
      closes: 780,
      step: 30,
      services: [
        { id: 'service0001', name: 'Short', minutes: 60, price: { type: 'on_request' } },
        { id: 'service0002', name: 'Long', minutes: 120, price: { type: 'on_request' } },
      ],
    });
    const busy = [quarter(14)];
    const input = { config: wide, day: FREE_DAY, now: THURSDAY_NOON, busy };
    expect(freeStarts({ ...input, serviceId: 'service0001' })).toEqual([
      quarter(12),
      quarter(12, 30),
      quarter(13),
      quarter(14, 30),
      quarter(15),
    ]);
    expect(freeStarts({ ...input, serviceId: 'service0002' })).toEqual([quarter(12)]);
  });

  it('frees a start again when the taken quarter ends right where the service begins', () => {
    const wide = parsed({ opens: 540, closes: 780, step: 30 });
    const starts = freeStarts({
      config: wide,
      serviceId: 'service0001',
      day: FREE_DAY,
      now: THURSDAY_NOON,
      busy: bookingCells(quarter(12), 60),
    });
    expect(starts[0]).toBe(quarter(13));
  });

  it('is empty for a service that was removed and for a day that does not exist', () => {
    const input = { config: parsed(), now: THURSDAY_NOON, busy: [] };
    expect(freeStarts({ ...input, serviceId: 'removed0001', day: FREE_DAY })).toEqual([]);
    expect(freeStarts({ ...input, serviceId: 'service0001', day: '2027-02-30' })).toEqual([]);
    expect(freeStarts({ ...input, serviceId: 'service0001', day: 'tomorrow' })).toEqual([]);
  });

  it('splits a service into quarters of an hour', () => {
    expect(bookingCells(quarter(12), 15)).toEqual([quarter(12)]);
    expect(bookingCells(quarter(12), 120)).toHaveLength(8);
    expect(bookingCells(quarter(12), 45)).toEqual([quarter(12), quarter(12, 15), quarter(12, 30)]);
  });
});

describe('the days, the time zones and the calendar', () => {
  const allDays = [0, 1, 2, 3, 4, 5, 6];

  it('counts the days of the site, not the days in UTC', () => {
    const days = bookableDays(parsed({ days: allDays }), at(1, 1, 1));
    expect(days[0]).toBe('2026-12-31');
  });

  it('crosses the end of a month and a year without skipping or repeating a day', () => {
    const days = bookableDays(parsed({ days: allDays }), at(1, 30, 12));
    expect(days).toHaveLength(LIMITS.bookingWindowDays + 1);
    expect(days.slice(0, 4)).toEqual(['2027-01-30', '2027-01-31', '2027-02-01', '2027-02-02']);
    expect(days).toContain('2027-02-28');
    expect(days).toContain('2027-03-01');
    expect(days).not.toContain('2027-02-29');
    expect(days.at(-1)).toBe('2027-03-31');
    expect(new Set(days).size).toBe(days.length);
    const year = bookableDays(parsed({ days: allDays }), at(12, 20, 12, 0, 2026));
    expect(year).toContain('2026-12-31');
    expect(year).toContain('2027-01-01');
  });

  it('knows a leap day and refuses a day that is not on the calendar', () => {
    expect(dayNumber('2028-02-29')).toBeDefined();
    expect(dayNumber('2027-02-29')).toBeUndefined();
    expect(dayNumber('2027-13-01')).toBeUndefined();
    expect(dayNumber('2027-1-1')).toBeUndefined();
  });

  it('lists only the open weekdays of the window', () => {
    const days = bookableDays(parsed({ days: [1] }), THURSDAY_NOON);
    expect(days.slice(0, 3)).toEqual(['2027-03-01', '2027-03-08', '2027-03-15']);
  });

  it('counts the hours of the day that clocks skip in spring', () => {
    const berlin = parsed({
      timeZone: 'Europe/Berlin',
      days: allDays,
      opens: 60,
      closes: 240,
      step: 30,
    });
    const starts = freeStarts({
      config: berlin,
      serviceId: 'service0001',
      day: '2027-03-28',
      now: at(3, 20),
      busy: [],
    });
    expect(starts).toEqual([at(3, 28, 0), at(3, 28, 0, 30), at(3, 28, 1)]);
  });

  it('counts the hour that clocks repeat in autumn twice, as the hours that pass', () => {
    const berlin = parsed({
      timeZone: 'Europe/Berlin',
      days: allDays,
      opens: 120,
      closes: 240,
      step: 60,
    });
    const starts = freeStarts({
      config: berlin,
      serviceId: 'service0001',
      day: '2026-10-25',
      now: at(10, 20, 0, 0, 2026),
      busy: [],
    });
    expect(starts).toEqual([
      at(10, 25, 0, 0, 2026),
      at(10, 25, 1, 0, 2026),
      at(10, 25, 2, 0, 2026),
    ]);
    expect(new Set(starts).size).toBe(starts.length);
  });

  it('keeps the same local hours on both sides of a clock change', () => {
    const berlin = parsed({ timeZone: 'Europe/Berlin', days: allDays, opens: 540, closes: 600 });
    const input = { config: berlin, serviceId: 'service0001', now: at(3, 20), busy: [] };
    expect(freeStarts({ ...input, day: '2027-03-27' })).toEqual([at(3, 27, 8)]);
    expect(freeStarts({ ...input, day: '2027-03-28' })).toEqual([at(3, 28, 7)]);
  });

  describe('the closing time on a day the clocks change', () => {
    const SHORT = [{ id: 'service0001', name: 'Cut', minutes: 15, price: { type: 'on_request' } }];

    const startsOn = (patch: object, day: string, now: number, serviceMinutes = 15) =>
      freeStarts({
        config: parsed({
          days: allDays,
          services: SHORT.map((service) => ({ ...service, minutes: serviceMinutes })),
          ...patch,
        }),
        serviceId: 'service0001',
        day,
        now,
        busy: [],
      });

    it('closes when the clocks jump over a closing time that does not exist, in New York', () => {
      const starts = startsOn(
        { timeZone: 'America/New_York', opens: 60, closes: 150, step: 15 },
        '2027-03-14',
        at(3, 1),
      );
      expect(starts).toEqual([at(3, 14, 6), at(3, 14, 6, 15), at(3, 14, 6, 30), at(3, 14, 6, 45)]);
    });

    it('closes when the clocks jump over a closing time that does not exist, in Berlin', () => {
      const starts = startsOn(
        { timeZone: 'Europe/Berlin', opens: 0, closes: 165, step: 60 },
        '2027-03-28',
        at(3, 20),
      );
      expect(starts).toEqual([at(3, 27, 23), at(3, 28, 0)]);
    });

    it('closes when the clocks jump in the southern spring, in Sydney', () => {
      const starts = startsOn(
        { timeZone: 'Australia/Sydney', opens: 60, closes: 150, step: 30 },
        '2027-10-03',
        at(9, 20),
      );
      expect(starts).toEqual([at(10, 2, 15), at(10, 2, 15, 30)]);
    });

    it('closes at the first time the clock shows when the closing hour repeats in autumn', () => {
      const starts = startsOn(
        { timeZone: 'America/New_York', opens: 30, closes: 90, step: 15 },
        '2027-11-07',
        at(10, 25),
      );
      expect(starts).toEqual([at(11, 7, 4, 30), at(11, 7, 4, 45), at(11, 7, 5), at(11, 7, 5, 15)]);
    });

    it('closes at the end of the day when the next midnight does not exist, in Havana', () => {
      const starts = startsOn(
        { timeZone: 'America/Havana', opens: 1320, closes: 1440, step: 30 },
        '2027-03-13',
        at(3, 1),
        60,
      );
      expect(starts).toEqual([at(3, 14, 3), at(3, 14, 3, 30), at(3, 14, 4)]);
    });

    it('keeps a closing time that exists exactly as written on an ordinary day', () => {
      const starts = startsOn(
        { timeZone: 'America/New_York', opens: 60, closes: 150, step: 15 },
        '2027-03-15',
        at(3, 1),
      );
      expect(starts[0]).toBe(at(3, 15, 5));
      expect(starts.at(-1)).toBe(at(3, 15, 6, 15));
    });
  });

  it('works for half-hour and 45-minute offsets', () => {
    const kathmandu = parsed({ timeZone: 'Asia/Kathmandu', days: allDays });
    const starts = freeStarts({
      config: kathmandu,
      serviceId: 'service0001',
      day: '2027-03-01',
      now: at(2, 25),
      busy: [],
    });
    expect(starts[0]).toBe(at(3, 1, 3, 15));
    for (const zone of ['Asia/Kolkata', 'Australia/Adelaide', 'America/St_Johns']) {
      const [first] = freeStarts({
        config: parsed({ timeZone: zone, days: allDays }),
        serviceId: 'service0001',
        day: '2027-03-01',
        now: at(2, 25),
        busy: [],
      });
      expect((first ?? 0) % (15 * MINUTE)).toBe(0);
    }
  });
});

describe('checking one booking against the configuration', () => {
  const input = (
    start: number,
    busy: number[] = [],
    now = THURSDAY_NOON,
    serviceId = 'service0001',
  ) => checkBooking(parsed(), serviceId, start, now, busy);

  it('accepts a free time', () => {
    expect(input(at(3, 1, 13))).toBeUndefined();
  });

  it('reports a taken time as taken, so the visitor can pick another', () => {
    expect(input(at(3, 1, 13), bookingCells(at(3, 1, 13), 60))).toBe('taken');
    expect(input(at(3, 1, 13), [at(3, 1, 13, 45)])).toBe('taken');
  });

  it.each([
    ['before opening', at(3, 1, 11)],
    ['after the last start', at(3, 1, 15)],
    ['off the step', at(3, 1, 13, 30)],
    ['on a closed weekday', at(3, 6, 13)],
    ['in the past', at(2, 20, 13)],
    ['beyond 60 days', at(5, 3, 13)],
  ])('reports a time %s as not offered', (_label, start) => {
    expect(input(start)).toBe('not_offered');
  });

  it('reports a removed service before anything else', () => {
    expect(input(at(3, 1, 13), [], THURSDAY_NOON, 'removed0001')).toBe('service_gone');
  });

  it('reports a time inside the notice as not offered, even when it is also taken', () => {
    expect(input(at(3, 1, 12), [at(3, 1, 12)], at(3, 1, 11))).toBe('not_offered');
  });
});

describe('the booking request', () => {
  const request = (patch: object = {}) => ({
    requestId: 'request-0000000001',
    form: '0123456789abcdef',
    serviceId: 'service0001',
    start: at(3, 1, 13),
    name: 'Ana',
    phoneCountry: 'BR',
    phone: '+55 11 91234-5678',
    email: '',
    turnstile: 'token',
    ...patch,
  });

  it('takes a complete request and refuses an unknown key', () => {
    expect(bookingRequestSchema.safeParse(request()).success).toBe(true);
    expect(bookingRequestSchema.safeParse(request({ extra: 1 })).success).toBe(false);
  });

  it.each([
    ['a start that is not on a quarter of an hour', { start: at(3, 1, 13) + 1 }],
    ['a start of zero', { start: 0 }],
    ['a negative start', { start: -900_000 }],
    ['a start that is not a whole number', { start: 1.5 }],
    ['a start after the year 2100', { start: at(1, 1, 0, 0, 2101) }],
    ['a service id of the wrong shape', { serviceId: 'Service 1' }],
    ['a version of the wrong size', { form: 'abc' }],
    ['a short request id', { requestId: 'short' }],
    ['a name above the raw bound', { name: 'a'.repeat(LIMITS.bookingName * 2 + 1) }],
    ['a country that is not on the list', { phoneCountry: 'XX' }],
    ['a country in lower case', { phoneCountry: 'br' }],
    ['a missing country', { phoneCountry: undefined }],
    ['a phone above the bound', { phone: '1'.repeat(LIMITS.bookingPhoneInput + 1) }],
    ['an e-mail above the bound', { email: 'a'.repeat(LIMITS.newsletterEmailInput + 1) }],
    ['a missing check token', { turnstile: undefined }],
    ['an empty check token', { turnstile: '' }],
  ])('refuses %s', (_label, patch) => {
    expect(bookingRequestSchema.safeParse(request(patch)).success).toBe(false);
  });
});

describe('the person who books', () => {
  const guest = (patch: object = {}) => ({ name: 'Ana', phone: '', email: '', ...patch });

  it('needs a name and a phone or an e-mail', () => {
    expect(bookingGuestSchema.safeParse(guest()).success).toBe(false);
    expect(bookingGuestSchema.safeParse(guest({ phone: '11 91234-5678' })).success).toBe(true);
    expect(bookingGuestSchema.safeParse(guest({ email: 'ana@example.com' })).success).toBe(true);
    expect(
      bookingGuestSchema.safeParse(guest({ phone: '11 91234-5678', email: 'ana@example.com' }))
        .success,
    ).toBe(true);
  });

  it('trims the text and writes the e-mail in lower case', () => {
    const result = bookingGuestSchema.parse(
      guest({ name: '  José 🙂  ', email: '  Ana@Example.COM ', phone: ' 11 91234-5678 ' }),
    );
    expect(result).toEqual({ name: 'José 🙂', email: 'ana@example.com', phone: '11 91234-5678' });
  });

  it.each([
    ['an empty name', { name: '   ', phone: '11 91234-5678' }],
    [
      'a name above the limit',
      { name: 'a'.repeat(LIMITS.bookingName + 1), phone: '11 91234-5678' },
    ],
    [
      'a name with a control character',
      { name: `Ana${String.fromCharCode(0)}`, phone: '11 91234-5678' },
    ],
    ['a phone with letters', { phone: 'call me' }],
    ['a phone that is too short', { phone: '123' }],
    ['an e-mail without a domain', { email: 'ana@' }],
    ['an unknown key', { phone: '11 91234-5678', extra: 1 }],
  ])('refuses %s', (_label, patch) => {
    expect(bookingGuestSchema.safeParse(guest(patch)).success).toBe(false);
  });
});

describe('the answers of the booking endpoints', () => {
  it('answers a made booking with its state, and an error from the closed list', () => {
    expect(
      bookingAnswerSchema.safeParse({ ok: true, status: 'pending', serviceName: 'Haircut' })
        .success,
    ).toBe(true);
    expect(
      bookingAnswerSchema.safeParse({ ok: true, status: 'confirmed', serviceName: 'Haircut' })
        .success,
    ).toBe(true);
    expect(
      bookingAnswerSchema.safeParse({ ok: true, status: 'declined', serviceName: 'Haircut' })
        .success,
    ).toBe(false);
    expect(bookingAnswerSchema.safeParse({ ok: true, status: 'pending' }).success).toBe(false);
    expect(
      bookingAnswerSchema.safeParse({ ok: true, status: 'pending', serviceName: '' }).success,
    ).toBe(false);
    for (const error of BOOKING_ERRORS) {
      expect(bookingAnswerSchema.safeParse({ error }).success).toBe(true);
    }
    expect(bookingAnswerSchema.safeParse({ error: 'booking.unknown' }).success).toBe(false);
  });

  it('answers the busy times with quarters of an hour only, a day at most', () => {
    expect(bookingBusyAnswerSchema.safeParse({ busy: [at(3, 1, 13)] }).success).toBe(true);
    expect(bookingBusyAnswerSchema.safeParse({ busy: [at(3, 1, 13) + 1] }).success).toBe(false);
    expect(bookingBusyAnswerSchema.safeParse({ busy: [], name: 'Ana' }).success).toBe(false);
    const many = Array.from({ length: 101 }, (_, index) => at(3, 1) + index * 900_000);
    expect(bookingBusyAnswerSchema.safeParse({ busy: many }).success).toBe(false);
  });

  it('asks for the busy times of a calendar day under a form version', () => {
    expect(
      bookingBusyQuerySchema.safeParse({ form: '0123456789abcdef', day: FREE_DAY }).success,
    ).toBe(true);
    expect(
      bookingBusyQuerySchema.safeParse({ form: '0123456789abcdef', day: '2027-02-30' }).success,
    ).toBe(false);
    expect(bookingBusyQuerySchema.safeParse({ form: 'x', day: FREE_DAY }).success).toBe(false);
  });

  it('has a translated error code for each booking error', () => {
    expect(BOOKING_ERRORS.filter((code) => code.startsWith('booking.'))).toEqual([
      'booking.unavailable',
      'booking.stale',
      'booking.taken',
      'booking.not_offered',
      'booking.full',
    ]);
  });
});

describe('the limits of the booking app', () => {
  it('keeps the numbers the specification fixes', () => {
    expect(LIMITS).toMatchObject({
      bookingServices: 10,
      bookingCellMinutes: 15,
      bookingNoticeMinutes: 120,
      bookingWindowDays: 60,
      bookingPendingHours: 48,
      bookingRetentionDays: 180,
      bookingPerIpPerHour: 5,
      bookingPerSitePerDay: 50,
      bookingPerIpPerDay: 10,
      bookingLivePerGuest: 3,
      formsPerProductPerDay: 1500,
    });
  });
});

function expectGone(site: Site) {
  const stripped = withoutDeadAppSections(site);
  expect(stripped.sections.some((entry) => entry.id === HOST)).toBe(false);
  expect(stripped.apps.booking).toBeUndefined();
  expect(stripped.nav.links.some((link) => link.targetSectionId === HOST)).toBe(false);
  expect(stripped.nav.button.targetSectionId).toBeUndefined();
}

describe('the booking section and app on a site', () => {
  it('keeps the booking app and its section together', () => {
    expect(APP_SECTION_TYPES.booking).toBe('booking');
    expect(withApp().apps.booking?.config.sectionId).toBe(HOST);
  });

  it('refuses a booking app whose section is missing or of another type', () => {
    expect(() =>
      siteSchema.parse({
        ...example,
        apps: { booking: { enabled: true, config: config({ sectionId: 'nosuchsect1' }) } },
      }),
    ).toThrow();
    expect(() =>
      siteSchema.parse({
        ...example,
        apps: {
          booking: { enabled: true, config: config({ sectionId: example.sections[0]?.id }) },
        },
      }),
    ).toThrow();
  });

  it('refuses a booking section with items, a missing button or an unknown content key', () => {
    const row = { id: 'rowrowrow01', title: 'x', text: 'y' };
    expect(() => section({ items: [row] })).toThrow();
    expect(() => section({ content: { title: 'Book a time' } })).toThrow();
    expect(() => section({ content: { title: 'Book', button: 'Book', consent: 'x' } })).toThrow();
  });

  it('shows the section on the published page only while the app hosts it', () => {
    expect(isPublishedSection(withApp(true), section())).toBe(true);
    expect(isPublishedSection(withApp(false), section())).toBe(false);
    const bare = siteSchema.parse({
      ...example,
      sections: [...example.sections.filter((entry) => entry.type !== 'booking'), section()],
    });
    expect(isPublishedSection(bare, section())).toBe(false);
  });

  it('drops a booking section whose app is off from the published copy', () => {
    const stripped = withoutDeadAppSections(withApp(false));
    expect(stripped.sections.some((entry) => entry.type === 'booking')).toBe(false);
    expect(stripped.apps.booking).toBeUndefined();
  });

  it('keeps the section and the app of a booking that is on', () => {
    const kept = withoutDeadAppSections(withApp(true));
    expect(kept.sections.some((entry) => entry.id === HOST)).toBe(true);
    expect(kept.apps.booking?.enabled).toBe(true);
  });

  it('drops the app with its section from the published copy when the section is hidden', () => {
    const stripped = withoutDeadAppSections(withApp(true, {}, [section({ hidden: true })]));
    expect(stripped.apps.booking).toBeUndefined();
  });

  it('treats a booking section with its items part hidden as dead: out of the page, the nav and the app', () => {
    const hiddenItems = section({ hide: { itens: true } });
    const site = siteSchema.parse({
      ...withApp(true, {}, [hiddenItems]),
      nav: {
        ...example.nav,
        button: { text: 'Book', targetSectionId: HOST },
        links: [{ text: 'Book', targetSectionId: HOST }],
      },
    });

    expect(isPublishedSection(site, hiddenItems)).toBe(false);
    expectGone(site);
  });

  it('does not count a booking section with its items part hidden as a visible section', () => {
    const only = siteSchema.parse({
      ...withApp(true, {}, [section({ hide: { itens: true } })]),
      sections: [section({ hide: { itens: true } })],
      nav: { ...example.nav, button: { text: 'Go' }, links: [] },
    });

    expect(hasVisibleSection(only)).toBe(false);
  });

  it('keeps a contact section with its items part hidden, as before', () => {
    const contact = example.sections.find((entry) => entry.type === 'contact');
    const site = siteSchema.parse({
      ...example,
      sections: example.sections.map((entry) =>
        entry.id === contact?.id ? { ...entry, hide: { itens: true } } : entry,
      ),
      apps: { contact_form: { enabled: true, config: { sectionId: contact?.id, notify: true } } },
    });

    expect(withoutDeadAppSections(site).sections.some((entry) => entry.id === contact?.id)).toBe(
      true,
    );
  });

  it('drops a booking section whose agenda the owner has not saved, with its nav targets and the app', () => {
    const site = siteSchema.parse({
      ...withApp(true, { ownerSaved: false }),
      nav: {
        ...example.nav,
        button: { text: 'Book', targetSectionId: HOST },
        links: [{ text: 'Book', targetSectionId: HOST }],
      },
    });

    expect(isPublishedSection(site, section())).toBe(false);
    expectGone(site);
  });

  it('keeps the section once the owner has saved the agenda', () => {
    const kept = withoutDeadAppSections(withApp(true));

    expect(kept.sections.some((entry) => entry.id === HOST)).toBe(true);
    expect(kept.apps.booking?.config.ownerSaved).toBe(true);
  });

  it('does not count an unsaved booking section as a visible section', () => {
    const only = siteSchema.parse({
      ...withApp(true, { ownerSaved: false }),
      sections: [section()],
      nav: { ...example.nav, button: { text: 'Go' }, links: [] },
    });

    expect(hasVisibleSection(only)).toBe(false);
  });

  it('needs the visitor check only while the app is on', () => {
    expect(siteNeedsVisitorCheck(withApp(true).apps)).toBe(true);
    expect(siteNeedsVisitorCheck(withApp(false).apps)).toBe(false);
  });

  it('keeps the booking app inside the product size limits', () => {
    const services = Array.from({ length: LIMITS.bookingServices }, (_, index) => ({
      id: `service${String(index).padStart(4, '0')}`,
      name: 'a'.repeat(LIMITS.bookingServiceName),
      minutes: 120,
      price: { type: 'amount', amount_minor: LIMITS.priceMinor, currency: 'BRL' },
    }));
    expect(() => withApp(true, { services })).not.toThrow();
  });
});

describe('guestChatLink', () => {
  const link = (typed: string, zone?: (typeof BOOKING_TIME_ZONES)[number], text = '') =>
    guestChatLink(typed, zone, text);

  it.each([
    ['+55 (11) 98888-7777', undefined, 'https://wa.me/5511988887777'],
    ['+51 987 654 321', 'America/Sao_Paulo', 'https://wa.me/51987654321'],
    ['+1 202 555 0100', 'UTC', 'https://wa.me/12025550100'],
    ['0055 11 98888-7777', 'UTC', 'https://wa.me/5511988887777'],
    ['(11) 98888-7777', 'America/Sao_Paulo', 'https://wa.me/5511988887777'],
    ['11 98888-7777', 'America/Manaus', 'https://wa.me/5511988887777'],
    ['(11) 3888-7777', 'America/Noronha', 'https://wa.me/551138887777'],
  ] as const)('links %s in %s to %s', (typed, zone, expected) => {
    expect(link(typed, zone)).toBe(expected);
  });

  it.each([
    ['(51) 98765-4321', 'America/Lima'],
    ['(51) 98765-4321', 'UTC'],
    ['(51) 98765-4321', undefined],
    ['11 98888-7777', 'America/Argentina/Buenos_Aires'],
    ['98888-7777', 'America/Sao_Paulo'],
    ['011 98888-7777', 'America/Sao_Paulo'],
    ['55 11 98888-7777', 'America/Sao_Paulo'],
    ['1'.repeat(12), 'America/Sao_Paulo'],
    ['+123', 'America/Sao_Paulo'],
    ['00', 'America/Sao_Paulo'],
    ['', 'America/Sao_Paulo'],
    ['javascript:alert(1)', 'America/Sao_Paulo'],
  ] as const)('shows %s in %s without a link', (typed, zone) => {
    expect(link(typed, zone)).toBeUndefined();
  });

  it('encodes the message', () => {
    expect(link('+55 11 98888-7777', undefined, 'Oi & "x"')).toBe(
      'https://wa.me/5511988887777?text=Oi%20%26%20%22x%22',
    );
  });
});

describe('service names in the translation core', () => {
  const entry = (source: string, text: string) => ({
    text,
    sourceHash: sourceHashOf(source),
    status: 'translated' as const,
  });
  const site = (extra: object = {}, sections?: object[]) => {
    const target = withApp(true, extra, sections);
    return englishOf(target, target.apps);
  };
  const names = (target: Site) =>
    collectFields(target, [])
      .filter((field) => field.id.startsWith('apps.booking'))
      .map((field) => [field.id, field.text, field.max]);

  it('collects each service name with its limit while the agenda is live', () => {
    const two = [
      ...config().services,
      { id: 'service0002', name: 'Beard trim', minutes: 30, price: { type: 'on_request' } },
    ];

    expect(names(site({ services: two }))).toEqual([
      ['apps.booking.config.services.0.name', 'Haircut', LIMITS.bookingServiceName],
      ['apps.booking.config.services.1.name', 'Beard trim', LIMITS.bookingServiceName],
    ]);
  });

  it.each([
    ['the owner has not saved the agenda', () => site({ ownerSaved: false })],
    ['the app is off', () => englishOf(withApp(false), withApp(false).apps)],
    ['the section is hidden', () => site({}, [section({ hidden: true })])],
    ['the items part is hidden', () => site({}, [section({ hide: { itens: true } })])],
  ])('collects no service name when %s', (_label, build) => {
    expect(names(build())).toEqual([]);
  });

  it('writes the translated name into the language page and keeps the rest of the agenda', () => {
    const translated = siteSchema.parse({
      ...site(),
      translations: {
        en: {
          'apps.booking.config.services.0.name': entry('Haircut', 'Corte de cabelo'),
        },
      },
    });

    const page = languagePage(translated, 'en');

    expect(page.apps.booking?.config.services[0]?.name).toBe('Corte de cabelo');
    expect(page.apps.booking?.config.services[0]?.id).toBe('service0001');
    expect(page.apps.booking?.config.opens).toBe(540);
  });

  it('gives the translated page the same form version as the source language', () => {
    const translated = siteSchema.parse({
      ...site(),
      translations: {
        en: { 'apps.booking.config.services.0.name': entry('Haircut', 'Corte de cabelo') },
      },
    });
    const source = translated.apps.booking?.config;
    const page = languagePage(translated, 'en').apps.booking?.config;

    expect(source && page && bookingVersion(page)).toBe(source && bookingVersion(source));
    expect(page?.services[0]?.name).not.toBe(source?.services[0]?.name);
  });

  it('keeps the original name when the entry is stale', () => {
    const stale = siteSchema.parse({
      ...site(),
      translations: {
        en: { 'apps.booking.config.services.0.name': entry('Another text', 'Corte') },
      },
    });

    expect(languagePage(stale, 'en').apps.booking?.config.services[0]?.name).toBe('Haircut');
  });
});
