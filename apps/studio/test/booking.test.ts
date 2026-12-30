import { APPS, disableApp, enableApp, setBookingConfig } from '@marea/apps-kit';
import {
  BOOKING_BUSY_PATH,
  BOOKING_PATH,
  bookingCells,
  bookingVersion,
  dayNumber,
  instantOfLocal,
  LIMITS,
  siteSchema,
  withoutDeadAppSections,
  type BookingConfig,
} from '@marea/schema';
import { bookingStore, openSiteScope } from '@marea/db';
import { sha256Hex } from '@marea/worker-kit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readBusy } from '../app/apps/booking-busy.server.ts';
import { sendBooking } from '../app/apps/booking.server.ts';
import { createBrake } from '../app/apps/statistics-brake.server.ts';
import { createSection } from '../app/lib/sections.ts';
import { defaultSite } from '../app/sites/default-site.ts';
import { resetTables } from './setup.ts';
import {
  addressOf,
  consoleSpies,
  countingDb,
  countRows,
  errorOf,
  expectAnswer,
  failingDb,
  printed,
  publishPage,
  seedHostedSites,
  visitorDeps,
  visitorRequest,
  visitorTest as test,
  type TurnstileVerdict,
} from './visitor-kit.ts';
import { SITE_ID } from './shared-kit.ts';

const SECTION = 'bookingsec1';
const SECRET = 'Ana Private Núñez 😀';
const PHONE = '+55 11 91234-5678';
const STORED = '+5511912345678';
const OTHER = '01890000-0000-7000-8000-000000000002';
const ORIGIN = `https://${addressOf(0)}`;
const ZONE = 'America/Sao_Paulo';
const NOW = Date.UTC(2026, 1, 2, 12);
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const at = (day: string, hour: number, minute = 0) =>
  instantOfLocal(ZONE, dayNumber(day) ?? 0, hour * 60 + minute);

const WEDNESDAY = '2026-02-04';
const TEN = at(WEDNESDAY, 10);

interface PageOptions {
  saved?: boolean;
  enabled?: boolean;
  hidden?: boolean;
  stripped?: boolean;
  settings?: Partial<Omit<BookingConfig, 'sectionId' | 'ownerSaved'>>;
}

function pageOf({ saved = true, enabled = true, hidden = false, settings = {} }: PageOptions = {}) {
  const draft = defaultSite('Loja', 'en');
  const section = { ...createSection('booking', SECTION, 'en'), hidden };
  const base = siteSchema.parse({ ...draft, sections: [...draft.sections, section] });
  const named = enableApp(base, 'booking', section, { bookingService: 'Consulta' });
  const { services, days, opens, closes, step, timeZone, confirm } = APPS.booking.defaultConfig(
    SECTION,
    { bookingService: 'Consulta' },
  );
  const withSettings = saved
    ? setBookingConfig(named, {
        services,
        days,
        opens,
        closes,
        step,
        timeZone,
        confirm,
        ...settings,
      })
    : named;
  return enabled ? withSettings : disableApp(withSettings, 'booking');
}

const configOf = (options: PageOptions = {}) => {
  const config = pageOf(options).apps.booking?.config;
  if (!config) throw new Error('the page has no agenda');
  return config;
};

const jsonOf = (options: PageOptions = {}) => {
  const site = pageOf(options);
  return JSON.stringify(options.stripped ? withoutDeadAppSections(site) : site);
};

const state = { form: '' };

async function publish(options: PageOptions = {}, siteId = SITE_ID) {
  await publishPage(siteId, jsonOf(options));
  if (siteId === SITE_ID) state.form = bookingVersion(configOf(options));
}

let serial = 0;

const guestPhone = (number: number) => `+55 11 9${String(number).padStart(8, '0')}`;

const body = (patch: object = {}) => ({
  requestId: `request-${String(++serial).padStart(10, '0')}`,
  form: state.form,
  serviceId: SECTION,
  start: TEN,
  name: SECRET,
  phoneCountry: 'BR',
  phone: guestPhone(serial),
  email: '',
  turnstile: 'token',
  ...patch,
});

const request = (payload: unknown, headers: Record<string, string> = {}) =>
  visitorRequest(BOOKING_PATH, ORIGIN, payload, headers);

const deps = (
  verdict: TurnstileVerdict = {},
  patch: Partial<ReturnType<typeof visitorDeps>['env']> = {},
) => visitorDeps(SITE_ID, NOW, verdict, patch);

const send = (payload: unknown = body(), headers: Record<string, string> = {}) =>
  sendBooking(request(payload, headers), deps());

const askBusy = (
  query: string,
  patch: Partial<ReturnType<typeof visitorDeps>['env']> = {},
  brake = createBrake(),
  ip = '203.0.113.9',
) =>
  readBusy(
    visitorRequest(
      `${BOOKING_BUSY_PATH}?${query}`,
      ORIGIN,
      null,
      { 'cf-connecting-ip': ip },
      'GET',
    ),
    { ...deps({}, patch), brake },
  );

const busyQuery = (day = WEDNESDAY) => `form=${state.form}&day=${day}`;

interface Row {
  id: string;
  site_id: string;
  request_id: string;
  service_id: string;
  service_name: string;
  minutes: number;
  start_at: number;
  status: string;
  name: string;
  phone: string;
  email: string;
  created_at: number;
}

const rows = async () =>
  (await test.DB.prepare('select * from bookings order by start_at, id').all<Row>()).results;

const total = () => countRows('bookings');

const slots = () => countRows('booking_slots');

beforeEach(async () => {
  await resetTables();
  await seedHostedSites([SITE_ID, OTHER]);
  await publish();
  await publish({}, OTHER);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('asking for a booking', () => {
  it('keeps the request waiting for approval with the service as it was shown, and holds the time', async () => {
    const response = await send(body({ name: '  Ana  ', phone: PHONE }));

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ ok: true, status: 'pending', serviceName: 'Consulta' });
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(await rows()).toMatchObject([
      {
        site_id: SITE_ID,
        service_id: SECTION,
        service_name: 'Consulta',
        minutes: 60,
        start_at: TEN,
        status: 'pending',
        name: 'Ana',
        phone: STORED,
        email: '',
        created_at: NOW,
      },
    ]);
    expect(await slots()).toBe(4);
  });

  it('confirms by itself when the agenda says so', async () => {
    await publish({ settings: { confirm: 'auto' } });

    const response = await send();

    expect(await response.json()).toEqual({
      ok: true,
      status: 'confirmed',
      serviceName: 'Consulta',
    });
    expect(await rows()).toMatchObject([{ status: 'confirmed' }]);
  });

  it('takes an e-mail instead of a phone and keeps both when both come', async () => {
    await send(body({ phone: '', email: 'ana@example.com', start: TEN }));
    await send(body({ phone: PHONE, email: 'bia@example.com', start: at(WEDNESDAY, 12) }));

    expect(await rows()).toMatchObject([
      { phone: '', email: 'ana@example.com' },
      { phone: STORED, email: 'bia@example.com' },
    ]);
  });

  it.each([
    ['a name of 80 characters', { name: 'ç'.repeat(80) }, 201],
    ['a name of 81 characters', { name: 'ç'.repeat(81) }, 400],
    ['a blank name', { name: '   ' }, 400],
    ['a control character in the name', { name: 'Ana\u0007' }, 400],
    ['no phone and no e-mail', { phone: '', email: '' }, 400],
    ['a phone with letters', { phone: 'call me' }, 400],
    ['a phone with too few digits', { phone: '12345' }, 400],
    ['a national number too long for the country', { phone: '11 98888 77770 1' }, 400],
    ['a plus number below 8 digits', { phone: '+55 123' }, 400],
    ['an e-mail without a domain', { phone: '', email: 'ana@' }, 400],
    ['a service that is not on the agenda', { serviceId: 'nobodyhere1' }, 400],
  ])('answers for %s', async (_label, patch, status) => {
    const response = await send(body(patch));

    expect([response.status, await total(), await slots()]).toEqual(
      status === 201 ? [201, 1, 4] : [status, 0, 0],
    );
  });

  it.each([
    ['an unknown key', { extra: 1 }],
    ['a short request id', { requestId: 'short' }],
    ['an empty token', { turnstile: '' }],
    ['a start that is not on a quarter', { start: TEN + 1 }],
    ['a start as text', { start: String(TEN) }],
    ['a negative start', { start: -TEN }],
    ['a version with the wrong shape', { form: 'ZZZ' }],
    ['a service id with capitals', { serviceId: 'BOOKINGSEC1' }],
    ['no service', { serviceId: undefined }],
    ['a name that is not text', { name: 12 }],
    ['no country', { phoneCountry: undefined }],
    ['a country that is not on the list', { phoneCountry: 'XX' }],
    ['a country in lower case', { phoneCountry: 'br' }],
    ['a country that is not text', { phoneCountry: 55 }],
  ])('refuses a request with %s before anything is stored', async (_label, patch) => {
    await expectAnswer(await send(body(patch)), 400, 'request.invalid');
    expect(await total()).toBe(0);
  });

  it('refuses a body above the size cap before reading it', async () => {
    await expectAnswer(await send(body({ name: 'a'.repeat(9000) })), 413, 'request.invalid');
  });
});

describe('the times the agenda offers', () => {
  it.each([
    ['exactly 2 hours from now', at('2026-02-02', 11), 201],
    ['a half hour short of 2 hours from now', at('2026-02-02', 10, 30), 409],
    ['the opening time', at(WEDNESDAY, 9), 201],
    ['the last start that fits before closing', at(WEDNESDAY, 17), 201],
    ['a start whose service ends after closing', at(WEDNESDAY, 17, 30), 409],
    ['a start before opening', at(WEDNESDAY, 8, 30), 409],
    ['a start off the step of 30 minutes', at(WEDNESDAY, 10, 15), 409],
    ['a closed weekday', at('2026-02-07', 10), 409],
    ['a day in the past', at('2026-02-01', 10), 409],
    ['the 60th day ahead', at('2026-04-03', 10), 201],
    ['the first day after the 60 days', at('2026-04-06', 10), 409],
  ])('answers for %s', async (_label, start, status) => {
    const response = await send(body({ start }));

    expect(response.status).toBe(status);
    if (status === 409) expect(await errorOf(response)).toBe('booking.not_offered');
    expect(await total()).toBe(status === 201 ? 1 : 0);
  });

  it('follows the step of the agenda, counted from the opening time', async () => {
    await publish({ settings: { step: 60 } });

    const half = await send(body({ start: at(WEDNESDAY, 10, 30) }));
    const hour = await send(body({ start: at(WEDNESDAY, 10) }));

    expect([half.status, hour.status]).toEqual([409, 201]);
  });

  it('keeps the length of a service across a clock change', async () => {
    await publish({
      settings: {
        timeZone: 'America/New_York',
        days: [0, 1, 2, 3, 4, 5, 6],
        opens: 60,
        closes: 360,
      },
    });
    const start = instantOfLocal('America/New_York', dayNumber('2026-03-08') ?? 0, 60);

    const response = await send(body({ start }));

    expect(response.status).toBe(201);
    expect((await rows())[0]?.start_at).toBe(start);
    expect(await slots()).toBe(4);
  });
});

describe('two people asking for the same time', () => {
  it('answers taken to the second one and keeps the first booking', async () => {
    const first = await send();
    const second = await send();

    expect([first.status, second.status]).toEqual([201, 409]);
    expect(await errorOf(second)).toBe('booking.taken');
    expect(await total()).toBe(1);
    expect(await slots()).toBe(4);
  });

  it('answers taken for a time that overlaps by one quarter and takes the one next to it', async () => {
    await publish({ settings: { step: 15, services: configOf().services } });
    await send(body({ start: at(WEDNESDAY, 10) }));

    const inside = await send(body({ start: at(WEDNESDAY, 10, 45) }));
    const before = await send(body({ start: at(WEDNESDAY, 9, 15) }));
    const next = await send(body({ start: at(WEDNESDAY, 11) }));
    const previous = await send(body({ start: at(WEDNESDAY, 9) }));

    expect([inside.status, before.status, next.status, previous.status]).toEqual([
      409, 409, 201, 201,
    ]);
  });

  it('lets exactly one of several requests that arrive together win', async () => {
    const answers = await Promise.all(
      [1, 2, 3, 4].map((last) => send(body(), { 'cf-connecting-ip': `203.0.113.${String(last)}` })),
    );

    const codes = answers.map((answer) => answer.status);
    expect(codes.filter((code) => code === 201)).toHaveLength(1);
    expect(codes.filter((code) => code === 409)).toHaveLength(3);
    expect(await total()).toBe(1);
    expect(await slots()).toBe(4);
  });

  it('frees the time when the owner declines the request', async () => {
    await send();
    const [first] = await rows();
    const store = bookingStore(openSiteScope({ d1: test.DB, now: () => NOW }));
    await store.move(SITE_ID, first?.id ?? '', 'declined', 'owner', NOW);

    expect((await send()).status).toBe(201);
    expect(await slots()).toBe(4);
  });

  it('frees the time of a request nobody answered in 48 hours', async () => {
    const start = at('2026-02-06', 10);
    await send(body({ start }));

    const later = await sendBooking(
      request(body({ start })),
      visitorDeps(SITE_ID, NOW + 48 * HOUR),
    );

    expect(later.status).toBe(201);
    expect(await slots()).toBe(4);
  });
});

describe('asking twice with the same request id', () => {
  it('answers the status of the first booking and creates nothing', async () => {
    const payload = body();

    const first = await send(payload);
    const again = await send({ ...payload, name: 'Someone else' });

    expect([first.status, again.status]).toEqual([201, 200]);
    expect(await again.json()).toEqual({ ok: true, status: 'pending', serviceName: 'Consulta' });
    expect((await rows()).map((row) => row.name)).toEqual([SECRET]);
    expect(await slots()).toBe(4);
  });

  it.each([
    ['another start', { start: at(WEDNESDAY, 14) }],
    ['another service', { serviceId: 'otherservice1' }],
  ])(
    'refuses the same request id with %s instead of reporting a time that was not booked',
    async (_label, patch) => {
      await publish({ settings: { confirm: 'auto' } });
      const payload = body();
      await send(payload);

      const again = await send({ ...payload, ...patch });

      expect([again.status, await errorOf(again)]).toEqual([409, 'booking.stale']);
      expect(await total()).toBe(1);
    },
  );

  it('answers confirmed for a booking that was confirmed by itself', async () => {
    await publish({ settings: { confirm: 'auto' } });
    const payload = body();

    await send(payload);

    expect(await (await send(payload)).json()).toEqual({
      ok: true,
      status: 'confirmed',
      serviceName: 'Consulta',
    });
  });

  it('keeps answering after the agenda changed or stopped taking bookings', async () => {
    const payload = body();
    await send(payload);
    await publish({ settings: { confirm: 'auto' } });
    const changed = await send(payload);
    await publish({ enabled: false });
    const off = await send(payload);

    expect([changed.status, off.status]).toEqual([200, 200]);
    expect(await total()).toBe(1);
  });

  it('answers taken when the first booking was declined, canceled or expired meanwhile', async () => {
    const payload = body();
    await send(payload);
    await test.DB.prepare("update bookings set status = 'canceled'").run();

    await expectAnswer(await send(payload), 409, 'booking.taken');
    expect(await total()).toBe(1);
  });

  it('counts the same request id of two sites apart', async () => {
    const payload = body();
    await send(payload);

    const other = await sendBooking(
      visitorRequest(BOOKING_PATH, `https://${addressOf(1)}`, {
        ...payload,
        form: bookingVersion(configOf()),
      }),
      visitorDeps(OTHER, NOW),
    );

    expect(other.status).toBe(201);
    expect(await total()).toBe(2);
    expect((await rows()).filter((row) => row.site_id === OTHER)).toHaveLength(1);
  });
});

describe('the agenda of the published page', () => {
  it.each([
    ['an agenda the owner never saved', { saved: false }],
    ['the app being off', { enabled: false }],
    ['the section being hidden', { hidden: true }],
    ['a copy stripped by the publish step with the app off', { enabled: false, stripped: true }],
  ])('answers unavailable for %s', async (_label, options) => {
    await publishPage(SITE_ID, jsonOf(options));

    await expectAnswer(await send(), 409, 'booking.unavailable');
    expect(await total()).toBe(0);
  });

  it.each([
    ['no copy of the page', undefined],
    ['a broken copy', '{"apps":'],
    ['a copy of another shape', '[]'],
  ])('answers unavailable with %s', async (_label, json) => {
    if (json === undefined) await test.BUCKET.delete(`sites/${SITE_ID}/published.json`);
    else await publishPage(SITE_ID, json);

    await expectAnswer(await send(), 409, 'booking.unavailable');
  });

  it('takes bookings again once the owner saves the agenda and publishes', async () => {
    await publishPage(SITE_ID, jsonOf({ saved: false }));
    const before = await send();
    await publish();
    const after = await send();

    expect([before.status, after.status]).toEqual([409, 201]);
  });

  it('works on a page stripped by the real publish step', async () => {
    await publish({ stripped: true });

    expect((await send()).status).toBe(201);
  });

  it('answers stale when the form of the visitor is not the one of the published agenda', async () => {
    const stale = await send(
      body({ form: bookingVersion(configOf({ settings: { confirm: 'auto' } })) }),
    );
    const fresh = await send();

    expect([stale.status, await errorOf(stale)]).toEqual([409, 'booking.stale']);
    expect(fresh.status).toBe(201);
    expect(await total()).toBe(1);
  });

  it('answers stale for a service whose length changed since the visitor opened the page', async () => {
    const [service] = configOf().services;
    if (!service) throw new Error('the agenda has no service');
    const old = state.form;
    await publish({ settings: { services: [{ ...service, minutes: 30 }] } });

    await expectAnswer(await send(body({ form: old })), 409, 'booking.stale');
  });

  it('accepts a request made before a service was renamed and books it under the published name', async () => {
    const [service] = configOf().services;
    if (!service) throw new Error('the agenda has no service');
    const old = state.form;
    await publish({ settings: { services: [{ ...service, name: 'Retorno' }] } });

    expect(state.form).toBe(old);
    const response = await send(body({ form: old }));
    expect(response.status).toBe(201);
    expect(await rows()).toMatchObject([{ service_name: 'Retorno' }]);
  });

  it('judges the request against the published agenda and not against a draft', async () => {
    await publish({ settings: { days: [1] } });

    await expectAnswer(await send(body({ start: TEN })), 409, 'booking.not_offered');
  });
});

describe('limits', () => {
  it('allows 5 requests an hour per IP and then answers 429, another IP still passes', async () => {
    for (let attempt = 0; attempt < LIMITS.bookingPerIpPerHour; attempt += 1) {
      const response = await send(body({ start: at(WEDNESDAY, 9 + attempt) }));
      expect(response.status).toBe(201);
    }

    const over = await send(body({ start: at(WEDNESDAY, 15) }));
    const elsewhere = await send(body({ start: at(WEDNESDAY, 15) }), {
      'cf-connecting-ip': '198.51.100.7',
    });

    expect([over.status, await errorOf(over)]).toEqual([429, 'request.rate_limited']);
    expect(elsewhere.status).toBe(201);
  });

  it('does not count a request that the form refuses, for the address, the site or the product', async () => {
    const old = state.form;
    const service = configOf().services[0];
    if (!service) throw new Error('the agenda has no service');
    await publish({ settings: { days: [1], services: [{ ...service, name: 'Retorno' }] } });
    const refused = [
      await send(body({ start: TEN })),
      await send(body({ form: old, start: TEN })),
      await send(body({ serviceId: 'nosuchservice' })),
    ];
    await publish({ enabled: false });
    refused.push(await send(body()));

    expect(await Promise.all(refused.map(errorOf))).toEqual([
      'booking.not_offered',
      'booking.stale',
      'request.invalid',
      'booking.unavailable',
    ]);
    expect(await total()).toBe(0);
    expect(await countRows('auth_limits')).toBe(0);
  });

  it('allows 50 bookings a day per site and then answers full, until the next day', async () => {
    const key = `booking:cap:${SITE_ID}:2026-02-02`;
    await test.DB.prepare('insert into auth_limits (key, count, expires_at) values (?, ?, ?)')
      .bind(key, LIMITS.bookingPerSitePerDay - 1, NOW + DAY)
      .run();

    const last = await send(body({ start: at(WEDNESDAY, 9) }), {
      'cf-connecting-ip': '198.51.100.1',
    });
    const over = await send(body({ start: at(WEDNESDAY, 12) }), {
      'cf-connecting-ip': '198.51.100.2',
    });
    const tomorrow = await sendBooking(
      request(body({ start: at(WEDNESDAY, 12) }), { 'cf-connecting-ip': '198.51.100.3' }),
      visitorDeps(SITE_ID, NOW + DAY),
    );

    expect([last.status, over.status, await errorOf(over), tomorrow.status]).toEqual([
      201,
      409,
      'booking.full',
      201,
    ]);
    expect(await total()).toBe(2);
  });

  it('allows 100 attempts a day per site, then answers 429 to any IP', async () => {
    await test.DB.prepare('insert into auth_limits (key, count, expires_at) values (?, ?, ?)')
      .bind(`booking:site:${SITE_ID}:2026-02-02`, 99, NOW + DAY)
      .run();

    const statuses: number[] = [];
    for (const [index, ip] of ['198.51.100.1', '198.51.100.2'].entries()) {
      const response = await send(body({ start: at(WEDNESDAY, 9 + 3 * index) }), {
        'cf-connecting-ip': ip,
      });
      statuses.push(response.status);
    }

    expect(statuses).toEqual([201, 429]);
  });

  it('allows 10 bookings a day per source across hours and then answers 429, another source still passes', async () => {
    const from = (hours: number, start: number) =>
      sendBooking(request(body({ start })), visitorDeps(SITE_ID, NOW + hours * HOUR));
    const statuses: number[] = [];
    for (let attempt = 0; attempt < LIMITS.bookingPerIpPerDay; attempt += 1) {
      const hours = Math.floor(attempt / LIMITS.bookingPerIpPerHour) * 2;
      statuses.push(
        (await from(hours, at(WEDNESDAY, 9 + (attempt % 5)) + Math.floor(attempt / 5) * DAY))
          .status,
      );
    }

    const over = await from(4, at(WEDNESDAY, 15));
    const elsewhere = await sendBooking(
      request(body({ start: at(WEDNESDAY, 15) }), { 'cf-connecting-ip': '198.51.100.7' }),
      visitorDeps(SITE_ID, NOW + 4 * HOUR),
    );

    expect(statuses).toEqual(Array(LIMITS.bookingPerIpPerDay).fill(201));
    expect([over.status, await errorOf(over)]).toEqual([429, 'request.rate_limited']);
    expect(elsewhere.status).toBe(201);
    expect(await total()).toBe(LIMITS.bookingPerIpPerDay + 1);
  });

  it('answers a retry of a stored booking when the limits of the source are used up', async () => {
    const first = body({ start: at(WEDNESDAY, 9) });
    expect((await send(first)).status).toBe(201);
    for (let attempt = 1; attempt < LIMITS.bookingPerIpPerHour; attempt += 1) {
      await send(body({ start: at(WEDNESDAY, 9 + attempt) }));
    }
    await expectAnswer(await send(body({ start: at(WEDNESDAY, 15) })), 429, 'request.rate_limited');
    const before = await countRows('auth_limits');

    const retry = await send(first);

    expect(retry.status).toBe(200);
    expect(await countRows('auth_limits')).toBe(before);
    expect(await total()).toBe(LIMITS.bookingPerIpPerHour);
  });

  it('allows 3 live bookings per phone and answers 429 to the 4th, from any source', async () => {
    const ask = (index: number, patch: object) =>
      send(body({ start: at(WEDNESDAY, 9 + 2 * index), ...patch }), {
        'cf-connecting-ip': `198.51.100.${String(index + 1)}`,
      });
    for (const index of [0, 1, 2]) expect((await ask(index, { phone: PHONE })).status).toBe(201);

    const over = await ask(3, { phone: PHONE });
    const otherPhone = await ask(4, { phone: guestPhone(7) });

    expect([over.status, await errorOf(over)]).toEqual([429, 'request.rate_limited']);
    expect(otherPhone.status).toBe(201);
    expect(await total()).toBe(4);
  });

  it('saves one form of the number whatever way it was typed or which country was picked', async () => {
    const typed = [
      { phoneCountry: 'BR', phone: '(11) 91234-5678' },
      { phoneCountry: 'BR', phone: '011 91234-5678' },
      { phoneCountry: 'BR', phone: '55 11 91234-5678' },
      { phoneCountry: 'BR', phone: '+55 11 91234-5678' },
      { phoneCountry: 'PT', phone: '0055 11 91234-5678' },
      { phoneCountry: 'US', phone: '+5511912345678' },
    ];
    for (const [index, guest] of typed.entries()) {
      const answer = await send(body({ start: at(WEDNESDAY, 9 + index), ...guest }), {
        'cf-connecting-ip': `198.51.100.${String(index + 1)}`,
      });
      expect(answer.status).toBe(index < LIMITS.bookingLivePerGuest ? 201 : 429);
    }

    const saved = (await rows()).map((row) => row.phone);
    expect(saved).toEqual(Array.from({ length: LIMITS.bookingLivePerGuest }, () => STORED));
  });

  it('saves the number with the country of the field when it was typed without a code', async () => {
    await send(body({ phoneCountry: 'PT', phone: '912 345 678' }));

    expect(await rows()).toMatchObject([{ phone: '+351912345678' }]);
  });

  it('counts the e-mail of the guest as well, and a retry of a held booking still answers', async () => {
    const mail = { phone: '', email: 'ana@example.com' };
    const sent: ReturnType<typeof body>[] = [];
    for (const index of [0, 1, 2]) {
      const payload = body({ start: at(WEDNESDAY, 9 + 2 * index), ...mail });
      sent.push(payload);
      expect(
        (await send(payload, { 'cf-connecting-ip': `198.51.100.${String(index + 1)}` })).status,
      ).toBe(201);
    }

    const over = await send(
      body({ start: at(WEDNESDAY, 16), phone: guestPhone(9), email: mail.email }),
      {
        'cf-connecting-ip': '198.51.100.9',
      },
    );
    const retry = await send(sent[0], { 'cf-connecting-ip': '198.51.100.9' });

    expect([over.status, retry.status]).toEqual([429, 200]);
  });

  it('keeps its limits apart from the other visitor forms', async () => {
    for (const other of ['contact', 'newsletter', 'subscribe', 'testimonial']) {
      await test.DB.prepare('insert into auth_limits (key, count, expires_at) values (?, ?, ?)')
        .bind(`${other}:ip:${await sha256Hex('203.0.113.9')}`, 10, NOW + DAY)
        .run();
    }

    expect((await send()).status).toBe(201);
  });

  it('writes with one batch for the booking on top of the two of the visitor checks', async () => {
    const queries: string[] = [];

    const response = await sendBooking(request(body()), deps({}, { DB: countingDb(queries) }));

    expect(response.status).toBe(201);
    expect(queries.filter((query) => query.includes('booking_slots'))).toHaveLength(5);
    expect(queries.filter((query) => query.includes('insert into bookings'))).toHaveLength(1);
  });
});

describe('who is asking', () => {
  it.each([
    ['a failed check', { human: false }],
    ['a pass for another action', { action: 'sign-in' }],
    ['a pass for another site', { cdata: OTHER }],
  ])('refuses %s without spending the limits or storing anything', async (_label, verdict) => {
    const response = await sendBooking(request(body()), deps(verdict));

    expect([response.status, await errorOf(response)]).toEqual([400, 'captcha.failed']);
    expect(await total()).toBe(0);
    expect(await countRows('auth_limits')).toBe(0);
  });

  it.each([
    ['an unknown site', 'https://nobody.plovatto.dev'],
    ['a page without TLS', ORIGIN.replace('https:', 'http:')],
    ['an address with a port', `${ORIGIN}:8443`],
  ])('refuses %s and sends no CORS grant', async (_label, origin) => {
    const response = await send(body(), { origin });

    expect([response.status, await errorOf(response)]).toEqual([403, 'request.forbidden']);
    expect(response.headers.get('access-control-allow-origin')).toBeNull();
    expect(await total()).toBe(0);
  });

  it('files the booking under the site of the origin and never under the body', async () => {
    const response = await sendBooking(
      visitorRequest(BOOKING_PATH, `https://${addressOf(1)}`, body({ siteId: SITE_ID })),
      visitorDeps(OTHER, NOW),
    );

    expect(response.status).toBe(400);
    expect(await total()).toBe(0);
  });

  it('keeps the two sites apart: the same time on each is free, and a site never sees the other busy', async () => {
    await send();
    const otherStart = at(WEDNESDAY, 14);
    const other = await sendBooking(
      visitorRequest(BOOKING_PATH, `https://${addressOf(1)}`, body({ start: otherStart })),
      visitorDeps(OTHER, NOW),
    );
    const otherBusy = await readBusy(
      visitorRequest(
        `${BOOKING_BUSY_PATH}?form=${bookingVersion(configOf())}&day=${WEDNESDAY}`,
        `https://${addressOf(1)}`,
        null,
        {},
        'GET',
      ),
      visitorDeps(OTHER, NOW),
    );

    expect(other.status).toBe(201);
    expect(await otherBusy.json()).toEqual({ busy: bookingCells(otherStart, 60) });
    expect((await rows()).map((row) => row.site_id).sort((a, b) => a.localeCompare(b))).toEqual(
      [SITE_ID, OTHER].sort((a, b) => a.localeCompare(b)),
    );
  });
});

describe('what the service keeps private', () => {
  it('logs nothing about a request that was stored or refused', async () => {
    const logs = consoleSpies();

    await send(body({ phone: PHONE }));
    await send(body({ phone: '' }));
    await publish({ enabled: false });
    await send();
    await askBusy(busyQuery());

    expect(printed(logs)).not.toContain(SECRET);
    expect(printed(logs)).not.toContain(PHONE);
  });

  it('logs only the error name and the site id when the handler fails', async () => {
    const logs = consoleSpies();

    const response = await sendBooking(
      request(body()),
      deps({}, { DB: failingDb(`boom ${SECRET}`) }),
    );

    expect([response.status, await errorOf(response)]).toEqual([500, 'error.unexpected']);
    expect(printed(logs)).not.toContain(SECRET);
    expect(printed(logs)).toContain(SITE_ID);
  });

  it('never echoes the input in an answer, and an answer has only the status and the service name', async () => {
    const answers = [
      await send(body({ phone: PHONE })),
      await send(body({ phone: PHONE })),
      await send(body({ name: '' })),
      await send(body({ turnstile: '' })),
    ];

    for (const response of answers) {
      const text = await response.text();
      expect(text).not.toContain(SECRET);
      expect(text).not.toContain(PHONE);
      expect(Object.keys(JSON.parse(text) as object).length).toBeLessThanOrEqual(3);
    }
  });

  it('answers a preflight only for a published site', async () => {
    const granted = await sendBooking(
      visitorRequest(BOOKING_PATH, ORIGIN, null, {}, 'OPTIONS'),
      deps(),
    );
    const refused = await sendBooking(
      visitorRequest(BOOKING_PATH, 'https://evil.test', null, {}, 'OPTIONS'),
      deps(),
    );

    expect(granted.status).toBe(204);
    expect(granted.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(refused.status).toBe(403);
  });
});

describe('reading the busy times of a day', () => {
  it('lists the quarters of pending and confirmed bookings and nothing about the guest', async () => {
    await send(body({ phone: PHONE }));
    await send(body({ phone: PHONE, start: at(WEDNESDAY, 14) }));
    await test.DB.prepare("update bookings set status = 'confirmed' where start_at = ?")
      .bind(at(WEDNESDAY, 14))
      .run();

    const response = await askBusy(busyQuery());
    const text = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(JSON.parse(text)).toEqual({
      busy: [...bookingCells(TEN, 60), ...bookingCells(at(WEDNESDAY, 14), 60)],
    });
    expect(text).not.toContain(SECRET);
    expect(text).not.toContain(PHONE);
  });

  it('leaves out declined, canceled and expired bookings and requests that waited 48 hours', async () => {
    await send();
    await send(body({ start: at(WEDNESDAY, 12) }));
    await send(body({ start: at(WEDNESDAY, 14) }));
    await test.DB.prepare("update bookings set status = 'declined' where start_at = ?")
      .bind(TEN)
      .run();
    await test.DB.prepare('update bookings set created_at = ? where start_at = ?')
      .bind(NOW - 48 * HOUR, at(WEDNESDAY, 14))
      .run();

    const response = await askBusy(busyQuery());

    expect(await response.json()).toEqual({ busy: bookingCells(at(WEDNESDAY, 12), 60) });
  });

  it('only counts the quarters of the day that was asked', async () => {
    await send();
    await send(body({ start: at('2026-02-05', 10) }));

    const response = await askBusy(busyQuery('2026-02-05'));

    expect(await response.json()).toEqual({ busy: bookingCells(at('2026-02-05', 10), 60) });
  });

  it.each([
    ['today', '2026-02-02', 200],
    ['the 60th day ahead', '2026-04-03', 200],
    ['the 61st day ahead', '2026-04-04', 400],
    ['yesterday', '2026-02-01', 400],
    ['a day that does not exist', '2026-02-30', 400],
    ['a date with the wrong shape', '2026-2-3', 400],
    ['a date with a time', '2026-02-03T10:00', 400],
  ])('answers for %s', async (_label, day, status) => {
    const response = await askBusy(busyQuery(day));

    expect(response.status).toBe(status);
    if (status === 400) expect(await errorOf(response)).toBe('request.invalid');
  });

  it('refuses a day outside the window and a closed weekday without reading the database', async () => {
    const queries: string[] = [];

    const far = await askBusy(busyQuery('2026-06-01'), { DB: countingDb(queries) });
    const past = await askBusy(busyQuery('2025-01-01'), { DB: countingDb(queries) });
    const closed = await askBusy(busyQuery('2026-02-07'), { DB: countingDb(queries) });

    expect([far.status, past.status, closed.status]).toEqual([400, 400, 200]);
    expect(await closed.json()).toEqual({ busy: [] });
    expect(queries).toEqual([]);
  });

  it('lets one network read 30 days a minute and then answers 429 before reading anything', async () => {
    const brake = createBrake();
    const queries: string[] = [];
    const from = (ip: string) => askBusy(busyQuery(), { DB: countingDb(queries) }, brake, ip);
    for (let index = 0; index < 30; index += 1) {
      expect((await from(`2001:db8:1:2::${String(index + 1)}`)).status).toBe(200);
    }
    const reads = vi.spyOn(test.BUCKET, 'get');
    queries.length = 0;

    const over = await from('2001:db8:1:2::ffff');
    const read = reads.mock.calls.length;
    const elsewhere = await from('2001:db8:1:3::1');

    await expectAnswer(over, 429, 'request.rate_limited');
    expect(over.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(read).toBe(0);
    expect(elsewhere.status).toBe(200);
    expect(queries).toHaveLength(1);
  });

  it('reads once for an open day', async () => {
    const queries: string[] = [];

    await askBusy(busyQuery(), { DB: countingDb(queries) });

    expect(queries).toHaveLength(1);
  });

  it.each([
    ['no day', () => `form=${state.form}`],
    ['no version', () => `day=${WEDNESDAY}`],
    ['an unknown key', () => `${busyQuery()}&x=1`],
    ['a repeated key', () => `${busyQuery()}&day=2026-02-05`],
    ['a version with the wrong shape', () => `form=ZZZ&day=${WEDNESDAY}`],
    ['an empty query', () => ''],
  ])('refuses a query with %s', async (_label, query) => {
    await expectAnswer(await askBusy(query()), 400, 'request.invalid');
  });

  it('answers stale and unavailable like the booking request does', async () => {
    const stale = await askBusy(
      `form=${bookingVersion(configOf({ settings: { confirm: 'auto' } }))}&day=${WEDNESDAY}`,
    );
    await publishPage(SITE_ID, jsonOf({ saved: false }));
    const unsaved = await askBusy(busyQuery());

    expect([stale.status, await errorOf(stale)]).toEqual([409, 'booking.stale']);
    expect([unsaved.status, await errorOf(unsaved)]).toEqual([409, 'booking.unavailable']);
  });

  it('refuses an origin that is not a published site and sends no grant', async () => {
    const response = await readBusy(
      visitorRequest(
        `${BOOKING_BUSY_PATH}?${busyQuery()}`,
        'https://nobody.plovatto.dev',
        null,
        {},
        'GET',
      ),
      deps(),
    );

    expect(response.status).toBe(403);
    expect(response.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('shows a day with the quarters of a time zone that is not the one of the server', async () => {
    await publish({
      settings: { timeZone: 'Asia/Tokyo', days: [0, 1, 2, 3, 4, 5, 6], opens: 0, closes: 120 },
    });
    const start = instantOfLocal('Asia/Tokyo', dayNumber('2026-02-03') ?? 0, 30);
    await send(body({ start }));
    await send(body({ start: instantOfLocal('Asia/Tokyo', dayNumber('2026-02-04') ?? 0, 0) }));

    const response = await askBusy(busyQuery('2026-02-03'));

    expect(await response.json()).toEqual({ busy: bookingCells(start, 60) });
  });
});
