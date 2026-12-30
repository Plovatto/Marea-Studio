import {
  BOOKING_STATUSES,
  bookingCells,
  bookingMove,
  LIMITS,
  type BookingMover,
  type BookingRecord,
  type BookingStatus,
} from '@marea/schema';
import { describe, expect, it } from 'vitest';
import {
  bookingStore,
  DbError,
  expireBookings,
  purgeBookings,
  type SiteScope,
} from '../src/index.ts';
import { ana, bia, create, DAY, DB, request, rowId, scope, useDatabase } from './setup.ts';

useDatabase();

const HOUR = 60 * 60 * 1000;
const QUARTER = 15 * 60 * 1000;
const NOW = Date.UTC(2026, 5, 10, 12);
const TEN = Date.UTC(2026, 5, 12, 13);

const store = (target: SiteScope = scope()) => bookingStore(target);

const phoneOf = (index: number) => `+55 11 9${String(index).padStart(8, '0')}`;

const record = (index: number, patch: Partial<BookingRecord> = {}): BookingRecord => ({
  id: rowId(index),
  requestId: request(index),
  serviceId: 'service001a',
  serviceName: 'Consulta',
  minutes: 60,
  start: TEN,
  status: 'pending',
  name: 'Ana Núñez',
  phone: phoneOf(index),
  email: '',
  createdAt: NOW,
  ...patch,
});

const cellsOf = (booking: BookingRecord) => bookingCells(booking.start, booking.minutes);

const make = (siteId: string, booking: BookingRecord) =>
  store().create(siteId, booking, cellsOf(booking));

const count = async (table: string, where = '1 = 1') =>
  (
    await DB.prepare(`select count(*) as total from ${table} where ${where}`).first<{
      total: number;
    }>()
  )?.total;

const statusOf = async (id: string) =>
  (
    await DB.prepare('select status from bookings where id = ?')
      .bind(id)
      .first<{ status: string }>()
  )?.status;

const slotsOf = async (id: string) =>
  (
    await DB.prepare('select time from booking_slots where booking_id = ? order by time')
      .bind(id)
      .all<{ time: number }>()
  ).results.map((row) => row.time);

const busy = (siteId: string, now = NOW, from = TEN - HOUR, to = TEN + 4 * HOUR) =>
  store().busyCells(siteId, from, to, now);

const spent = async (siteId: string, now = NOW) =>
  (
    await DB.prepare('select count from auth_limits where key = ?')
      .bind(`booking:cap:${siteId}:${new Date(now).toISOString().slice(0, 10)}`)
      .first<{ count: number }>()
  )?.count;

async function seed(siteId: string, index: number, status: BookingStatus, patch = {}) {
  const booking = record(index, { status: 'pending', ...patch });
  await DB.prepare(
    `insert into bookings (id, site_id, request_id, service_id, service_name, minutes, start_at, status, name, phone, email, created_at, updated_at)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      booking.id,
      siteId,
      booking.requestId,
      booking.serviceId,
      booking.serviceName,
      booking.minutes,
      booking.start,
      status,
      booking.name,
      booking.phone,
      booking.email,
      booking.createdAt,
      booking.createdAt,
    )
    .run();
  if (status === 'pending' || status === 'confirmed') {
    await DB.batch(
      cellsOf(booking).map((cell) =>
        DB.prepare('insert into booking_slots (site_id, time, booking_id) values (?, ?, ?)').bind(
          siteId,
          cell,
          booking.id,
        ),
      ),
    );
  }
  return booking;
}

describe('creating a booking', () => {
  it('keeps the booking and one row for each quarter of an hour it takes, in the same batch', async () => {
    const { id } = await create(ana(), 'ana-site');
    const booking = record(1, { minutes: 120, phone: '+55 11 91234-5678' });

    expect(await make(id, booking)).toEqual({ outcome: 'created' });

    expect(await DB.prepare('select * from bookings').first()).toMatchObject({
      id: booking.id,
      site_id: id,
      request_id: booking.requestId,
      service_id: 'service001a',
      service_name: 'Consulta',
      minutes: 120,
      start_at: TEN,
      status: 'pending',
      name: 'Ana Núñez',
      phone: '+55 11 91234-5678',
      email: '',
      created_at: NOW,
      updated_at: NOW,
    });
    expect(await slotsOf(booking.id)).toEqual(cellsOf(booking));
    expect(await slotsOf(booking.id)).toHaveLength(8);
  });

  it('trims the guest and refuses a guest without a phone and an e-mail', async () => {
    const { id } = await create(ana(), 'ana-site');

    await make(id, record(1, { name: '  Ana  ', phone: ' 11 91234-5678 ' }));

    expect(await DB.prepare('select name, phone from bookings').first()).toEqual({
      name: 'Ana',
      phone: '11 91234-5678',
    });
    await expect(make(id, record(2, { phone: '', email: '' }))).rejects.toThrow();
    await expect(make(id, record(3, { name: ' ' }))).rejects.toThrow();
    expect(await count('bookings')).toBe(1);
  });

  it('refuses cells that are not the ones of the start and the length', async () => {
    const { id } = await create(ana(), 'ana-site');
    const booking = record(1);

    await expect(store().create(id, booking, cellsOf(booking).slice(1))).rejects.toThrow(
      RangeError,
    );
    await expect(
      store().create(id, booking, [TEN + 1, ...cellsOf(booking).slice(1)]),
    ).rejects.toThrow();
    await expect(store().create(id, record(2, { start: TEN + 1 }), [])).rejects.toThrow();
    await expect(store().create(id, record(3, { minutes: 50 }), [])).rejects.toThrow();
    await expect(
      store().create(id, record(4, { status: 'declined' as 'pending' }), cellsOf(record(4))),
    ).rejects.toThrow();
    expect(await count('bookings')).toBe(0);
    expect(await count('booking_slots')).toBe(0);
  });

  it.each([
    ['the same start', 0, 60],
    ['a start inside the first', QUARTER, 30],
    ['a longer booking that covers the first', -QUARTER, 120],
    ['a start on the last quarter of the first', 3 * QUARTER, 15],
    ['a start one quarter before the first', -QUARTER, 30],
  ])('takes nothing for %s and leaves no half booking behind', async (_label, shift, minutes) => {
    const { id } = await create(ana(), 'ana-site');
    await make(id, record(1));
    const second = record(2, { start: TEN + shift, minutes });

    expect(await make(id, second)).toEqual({ outcome: 'taken' });

    expect(await count('bookings')).toBe(1);
    expect(await count('booking_slots')).toBe(4);
    expect(await slotsOf(second.id)).toEqual([]);
  });

  it('lets a booking start exactly where another ends or end exactly where another starts', async () => {
    const { id } = await create(ana(), 'ana-site');
    await make(id, record(1));

    const after = await make(id, record(2, { start: TEN + HOUR }));
    const before = await make(id, record(3, { start: TEN - HOUR }));

    expect([after, before]).toEqual([{ outcome: 'created' }, { outcome: 'created' }]);
    expect(await count('booking_slots')).toBe(12);
  });

  it('lets exactly one of several bookings that ask for overlapping times win at the same moment', async () => {
    const { id } = await create(ana(), 'ana-site');
    const asks = [
      record(1, { start: TEN, minutes: 60 }),
      record(2, { start: TEN + QUARTER, minutes: 30 }),
      record(3, { start: TEN - QUARTER, minutes: 30 }),
      record(4, { start: TEN + 3 * QUARTER, minutes: 120 }),
      record(5, { start: TEN, minutes: 15 }),
    ];

    const results = await Promise.all(asks.map((ask) => make(id, ask)));

    const winners = asks.filter((_ask, index) => results[index]?.outcome === 'created');
    expect(winners).toHaveLength(1);
    expect(results.filter((result) => result.outcome === 'taken')).toHaveLength(4);
    expect(await count('bookings')).toBe(1);
    const [winner] = winners;
    expect(await slotsOf(winner?.id ?? '')).toEqual(cellsOf(winner ?? record(0)));
    expect(await count('booking_slots')).toBe(cellsOf(winner ?? record(0)).length);
    expect(await spent(id)).toBe(1);
  });

  it('lets two bookings that do not overlap both win when they ask at the same moment', async () => {
    const { id } = await create(ana(), 'ana-site');

    const results = await Promise.all([
      make(id, record(1)),
      make(id, record(2, { start: TEN + HOUR })),
    ]);

    expect(results).toEqual([{ outcome: 'created' }, { outcome: 'created' }]);
  });

  it('answers duplicate with the status of the first booking for the same request id and creates nothing', async () => {
    const { id } = await create(ana(), 'ana-site');
    await make(id, record(1, { status: 'confirmed' }));

    const again = await make(id, record(2, { requestId: request(1), start: TEN + 3 * HOUR }));

    expect(again).toEqual({
      outcome: 'duplicate',
      first: { status: 'confirmed', serviceId: 'service001a', serviceName: 'Consulta', start: TEN },
    });
    expect(await count('bookings')).toBe(1);
    expect(await count('booking_slots')).toBe(4);
    expect(await spent(id)).toBe(1);
  });

  it('answers duplicate with the status the booking has now, also after the owner declined it', async () => {
    const { id } = await create(ana(), 'ana-site');
    const first = record(1);
    await make(id, first);
    await store().move(id, first.id, 'declined', 'owner', NOW);

    expect(await make(id, record(2, { requestId: first.requestId }))).toEqual({
      outcome: 'duplicate',
      first: { status: 'declined', serviceId: 'service001a', serviceName: 'Consulta', start: TEN },
    });
    expect((await store().byRequest(id, first.requestId))?.status).toBe('declined');
  });

  it('answers duplicate even when the repeated request asks for a time that is taken', async () => {
    const { id } = await create(ana(), 'ana-site');
    await make(id, record(1));

    expect(await make(id, record(2, { requestId: request(1) }))).toEqual({
      outcome: 'duplicate',
      first: { status: 'pending', serviceId: 'service001a', serviceName: 'Consulta', start: TEN },
    });
  });

  it('takes the same request id of two sites apart', async () => {
    const first = await create(ana(), 'ana-site');
    const second = await create(bia(), 'bia-site');

    expect(await make(first.id, record(1))).toEqual({ outcome: 'created' });
    expect(await make(second.id, record(2, { requestId: request(1) }))).toEqual({
      outcome: 'created',
    });
  });

  it('does not let the owner confirm a request whose cells were freed for another booking', async () => {
    const { id } = await create(ana(), 'ana-site');
    const old = record(1);
    await make(id, old);
    await make(id, record(2, { createdAt: NOW + 48 * HOUR }));

    const late = await store().move(id, old.id, 'confirmed', 'owner', NOW + 48 * HOUR - 1);

    expect(late).toBe('refused');
    expect(await statusOf(old.id)).toBe('pending');
    expect(await slotsOf(old.id)).toEqual([]);
    expect(await slotsOf(rowId(2))).toEqual(cellsOf(record(2)));
    expect(await busy(id, NOW + 48 * HOUR)).toEqual(cellsOf(record(2)));
  });

  it('answers NOT_FOUND for a site that does not exist and refuses an id that is not version 7', async () => {
    await expect(make('01890000-0000-7000-8000-00000000ffff', record(1))).rejects.toEqual(
      new DbError('NOT_FOUND'),
    );
    await expect(make('not-a-site', record(1))).rejects.toThrow();
    expect(await count('bookings')).toBe(0);
    expect(await count('booking_slots')).toBe(0);
  });

  it('frees the quarters of a pending booking that waited 48 hours, and only from that moment', async () => {
    const { id } = await create(ana(), 'ana-site');
    const old = record(1);
    await make(id, old);

    const early = await make(id, record(2, { createdAt: NOW + 48 * HOUR - 1 }));
    const exact = await make(id, record(3, { createdAt: NOW + 48 * HOUR }));

    expect([early, exact]).toEqual([{ outcome: 'taken' }, { outcome: 'created' }]);
    expect(await slotsOf(old.id)).toEqual([]);
    expect(await statusOf(old.id)).toBe('pending');
  });

  it('never frees the quarters of a confirmed booking, however old', async () => {
    const { id } = await create(ana(), 'ana-site');
    await make(id, record(1, { status: 'confirmed' }));

    expect(await make(id, record(2, { createdAt: NOW + 30 * DAY }))).toEqual({ outcome: 'taken' });
    expect(await slotsOf(rowId(1))).toHaveLength(4);
  });
});

describe('the daily limit of a site', () => {
  const fill = (siteId: string, total: number, now = NOW) =>
    DB.prepare('insert into auth_limits (key, count, expires_at) values (?, ?, ?)')
      .bind(`booking:cap:${siteId}:${new Date(now).toISOString().slice(0, 10)}`, total, now + DAY)
      .run();

  it('takes the 50th booking of the day and answers full to the 51st, creating nothing', async () => {
    const { id } = await create(ana(), 'ana-site');
    await fill(id, LIMITS.bookingPerSitePerDay - 1);

    const last = await make(id, record(1));
    const over = await make(id, record(2, { start: TEN + 3 * HOUR }));

    expect([last, over]).toEqual([{ outcome: 'created' }, { outcome: 'full' }]);
    expect(await count('bookings')).toBe(1);
    expect(await spent(id)).toBe(LIMITS.bookingPerSitePerDay);
  });

  it('keeps counting for one site apart from the other and starts again the next UTC day', async () => {
    const first = await create(ana(), 'ana-site');
    const second = await create(bia(), 'bia-site');
    await fill(first.id, LIMITS.bookingPerSitePerDay);

    const other = await make(second.id, record(1));
    const tomorrow = await make(first.id, record(2, { createdAt: Date.UTC(2026, 5, 11, 0, 0, 1) }));

    expect([other, tomorrow]).toEqual([{ outcome: 'created' }, { outcome: 'created' }]);
  });

  it('does not spend the limit on a booking that was taken, repeated or invalid', async () => {
    const { id } = await create(ana(), 'ana-site');
    await fill(id, LIMITS.bookingPerSitePerDay - 2);
    await make(id, record(1));

    const taken = await make(id, record(2));
    const repeated = await make(id, record(3, { requestId: request(1), start: TEN + 5 * HOUR }));
    await expect(make(id, record(4, { name: '', start: TEN + 7 * HOUR }))).rejects.toThrow();

    expect([taken, repeated]).toEqual([
      { outcome: 'taken' },
      {
        outcome: 'duplicate',
        first: { status: 'pending', serviceId: 'service001a', serviceName: 'Consulta', start: TEN },
      },
    ]);
    expect(await spent(id)).toBe(LIMITS.bookingPerSitePerDay - 1);
  });
});

describe('the live bookings of one guest', () => {
  const GUEST = { phone: '+55 11 91234-5678', email: 'ana@example.com' };
  const later = (index: number) => TEN + index * 2 * HOUR;
  const book = (siteId: string, index: number, patch: Partial<BookingRecord> = {}) =>
    make(siteId, record(index, { start: later(index), ...patch }));
  const fillGuest = async (siteId: string, patch: Partial<BookingRecord> = {}) => {
    for (const index of [1, 2, 3]) {
      expect(await book(siteId, index, { phone: GUEST.phone, ...patch })).toEqual({
        outcome: 'created',
      });
    }
  };

  it('allows 3 and answers guest_limit to the 4th of the same phone, creating and spending nothing', async () => {
    const { id } = await create(ana(), 'ana-site');
    await fillGuest(id);

    const over = await book(id, 4, { phone: GUEST.phone });

    expect(over).toEqual({ outcome: 'guest_limit' });
    expect(await count('bookings')).toBe(3);
    expect(await count('booking_slots')).toBe(12);
    expect(await spent(id)).toBe(3);
  });

  it('compares phones by their digits, whatever the formatting', async () => {
    const { id } = await create(ana(), 'ana-site');
    const typed = ['+55 (11) 91234-5678', '5511912345678', '+55 11 91234.5678'];
    for (const [index, phone] of typed.entries()) {
      expect(await book(id, index + 1, { phone })).toEqual({ outcome: 'created' });
    }

    const reformatted = await book(id, 4, { phone: '55-11-91234 5678' });
    const otherNumber = await book(id, 5, { phone: '+55 11 91234-5679' });

    expect([reformatted, otherNumber]).toEqual([
      { outcome: 'guest_limit' },
      { outcome: 'created' },
    ]);
  });

  it('counts a booking once when both its phone and its e-mail match', async () => {
    const { id } = await create(ana(), 'ana-site');
    const both = { phone: GUEST.phone, email: GUEST.email };
    expect(await book(id, 1, both)).toEqual({ outcome: 'created' });
    expect(await book(id, 2, both)).toEqual({ outcome: 'created' });

    const third = await book(id, 3, both);
    const fourth = await book(id, 4, both);

    expect([third, fourth]).toEqual([{ outcome: 'created' }, { outcome: 'guest_limit' }]);
  });

  it('adds up the bookings found by phone and the ones found by e-mail', async () => {
    const { id } = await create(ana(), 'ana-site');
    expect(await book(id, 1, { phone: GUEST.phone, email: '' })).toEqual({ outcome: 'created' });
    expect(await book(id, 2, { phone: '', email: GUEST.email })).toEqual({ outcome: 'created' });
    expect(await book(id, 3, { phone: '55 11 91234 5678', email: 'bia@example.com' })).toEqual({
      outcome: 'created',
    });

    expect(await book(id, 4, GUEST)).toEqual({ outcome: 'guest_limit' });
  });

  it('refuses a guest whose phone has no digits and who gave no e-mail, creating nothing', async () => {
    const { id } = await create(ana(), 'ana-site');

    await expect(book(id, 1, { phone: '+ ( ) - .', email: '' })).rejects.toThrow();

    expect(await DB.prepare('select count(*) as total from bookings').first('total')).toBe(0);
  });

  it('keeps the phone digits of every booking in a generated column', async () => {
    const { id } = await create(ana(), 'ana-site');
    await book(id, 1, { phone: GUEST.phone, email: '' });
    await book(id, 2, { phone: '', email: GUEST.email });

    const rows = await DB.prepare(
      'select phone_digits as digits from bookings order by start_at',
    ).all();

    expect(rows.results).toEqual([{ digits: '5511912345678' }, { digits: '' }]);
  });

  it('counts the same e-mail even when the phone changes, and ignores an empty value', async () => {
    const { id } = await create(ana(), 'ana-site');
    await fillGuest(id, { phone: '', email: GUEST.email });

    const sameEmail = await book(id, 4, { phone: '+55 11 90000-0000', email: GUEST.email });
    const otherEmail = await book(id, 5, { phone: '', email: 'bia@example.com' });
    const noPhoneNoMail = await book(id, 6, { phone: '+55 11 98888-0000', email: '' });

    expect([sameEmail, otherEmail, noPhoneNoMail]).toEqual([
      { outcome: 'guest_limit' },
      { outcome: 'created' },
      { outcome: 'created' },
    ]);
  });

  it('does not count what is over, expired or canceled, or what belongs to another site', async () => {
    const first = await create(ana(), 'ana-site');
    const second = await create(bia(), 'bia-site');
    await fillGuest(first.id);
    await DB.prepare("update bookings set status = 'canceled' where id = ?").bind(rowId(1)).run();
    await DB.prepare('update bookings set start_at = ? where id = ?')
      .bind(NOW - 3 * HOUR, rowId(2))
      .run();

    const freed = await book(first.id, 4, { phone: GUEST.phone });
    const elsewhere = await book(second.id, 5, { phone: GUEST.phone });
    const refilled = await book(first.id, 6, { phone: GUEST.phone });
    const over = await book(first.id, 7, { phone: GUEST.phone });

    expect([freed, elsewhere, refilled, over]).toEqual([
      { outcome: 'created' },
      { outcome: 'created' },
      { outcome: 'created' },
      { outcome: 'guest_limit' },
    ]);
  });

  it('counts a pending booking only while it is held, and a confirmed one until it starts', async () => {
    const { id } = await create(ana(), 'ana-site');
    await fillGuest(id);
    await DB.prepare("update bookings set status = 'confirmed' where id = ?").bind(rowId(1)).run();
    await DB.prepare('update bookings set created_at = ? where id = ?')
      .bind(NOW - 49 * HOUR, rowId(2))
      .run();

    const created = await book(id, 4, { phone: GUEST.phone });
    const over = await book(id, 5, { phone: GUEST.phone });

    expect([created, over]).toEqual([{ outcome: 'created' }, { outcome: 'guest_limit' }]);
  });

  it('answers a repeated request as a duplicate even when the guest is at the limit', async () => {
    const { id } = await create(ana(), 'ana-site');
    await fillGuest(id);

    const again = await make(id, record(3, { start: later(3), phone: GUEST.phone }));

    expect(again).toMatchObject({ outcome: 'duplicate' });
    expect(await count('bookings')).toBe(3);
  });

  it('answers taken or full, not guest_limit, while the guest still has room', async () => {
    const { id } = await create(ana(), 'ana-site');
    await book(id, 1, { phone: GUEST.phone });

    const taken = await make(id, record(2, { start: later(1), phone: GUEST.phone }));
    await DB.prepare('update auth_limits set count = ? where key = ?')
      .bind(LIMITS.bookingPerSitePerDay, `booking:cap:${id}:2026-06-10`)
      .run();
    const full = await book(id, 3, { phone: GUEST.phone });

    expect([taken, full]).toEqual([{ outcome: 'taken' }, { outcome: 'full' }]);
  });
});

describe('reading the busy times', () => {
  it('lists the quarters of pending and confirmed bookings, in order, and nothing else', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, 1, 'pending', { start: TEN });
    await seed(id, 2, 'confirmed', { start: TEN + 2 * HOUR });
    await seed(id, 3, 'declined', { start: TEN + 4 * HOUR });
    await seed(id, 4, 'canceled', { start: TEN + 6 * HOUR });
    await seed(id, 5, 'expired', { start: TEN + 8 * HOUR });

    const times = await busy(id, NOW, TEN - HOUR, TEN + 12 * HOUR);

    expect(times).toEqual([...bookingCells(TEN, 60), ...bookingCells(TEN + 2 * HOUR, 60)]);
  });

  it('includes the first quarter of the range and leaves out the first one after it', async () => {
    const { id } = await create(ana(), 'ana-site');
    await make(id, record(1));

    expect(await busy(id, NOW, TEN, TEN + QUARTER)).toEqual([TEN]);
    expect(await busy(id, NOW, TEN - QUARTER, TEN)).toEqual([]);
    expect(await busy(id, NOW, TEN + 4 * QUARTER, TEN + 5 * QUARTER)).toEqual([]);
  });

  it('stops counting a pending booking that is 48 hours old, to the millisecond, and never a confirmed one', async () => {
    const { id } = await create(ana(), 'ana-site');
    await make(id, record(1));
    await make(id, record(2, { start: TEN + 2 * HOUR, status: 'confirmed' }));

    const justBefore = await busy(id, NOW + 48 * HOUR - 1);
    const exactly = await busy(id, NOW + 48 * HOUR);

    expect(justBefore).toHaveLength(8);
    expect(exactly).toEqual(bookingCells(TEN + 2 * HOUR, 60));
  });

  it('only answers for the site that asked', async () => {
    const first = await create(ana(), 'ana-site');
    const second = await create(bia(), 'bia-site');
    await make(first.id, record(1));

    expect(await busy(second.id)).toEqual([]);
    expect(await busy(first.id)).toHaveLength(4);
    expect(await store().byRequest(second.id, request(1))).toBeUndefined();
  });

  it.each([
    ['an empty range', TEN, TEN],
    ['a reversed range', TEN + HOUR, TEN],
    ['a range longer than 26 hours', TEN, TEN + 26 * HOUR + 1],
  ])('refuses %s', async (_label, from, to) => {
    const { id } = await create(ana(), 'ana-site');

    await expect(busy(id, NOW, from, to)).rejects.toThrow();
  });

  it('reads one day of busy times with an index, never the whole table', async () => {
    const plan = await DB.prepare(
      `explain query plan select s.time from booking_slots s join bookings b on b.id = s.booking_id
       where s.site_id = ? and s.time >= ? and s.time < ? order by s.time`,
    )
      .bind('x', 0, 1)
      .all<{ detail: string }>();

    const text = plan.results.map((row) => row.detail).join(' ');
    expect(text).toContain('PRIMARY KEY');
    expect(text).not.toMatch(/SCAN s|SCAN booking_slots/);
  });
});

const MOVERS: BookingMover[] = ['owner', 'system'];

describe('moving a booking between states', () => {
  const expectedOf = (from: BookingStatus, to: BookingStatus, by: BookingMover) => {
    const outcome = bookingMove(from, to, by);
    if (from === 'pending' && to === 'expired' && by === 'system') return 'refused';
    return outcome === 'move' ? 'moved' : outcome;
  };

  it.each(
    BOOKING_STATUSES.flatMap((from) =>
      BOOKING_STATUSES.flatMap((to) => MOVERS.map((by) => [from, to, by] as const)),
    ),
  )('answers as the state machine does for %s to %s by %s', async (from, to, by) => {
    const { id } = await create(ana(), 'ana-site');
    const booking = await seed(id, 1, from, { createdAt: NOW - HOUR });

    const result = await store().move(id, booking.id, to, by, NOW);

    expect(result).toBe(expectedOf(from, to, by));
    const stored = result === 'moved' ? to : from;
    expect(await statusOf(booking.id)).toBe(stored);
    const holding = stored === 'pending' || stored === 'confirmed';
    expect(await slotsOf(booking.id)).toEqual(holding ? cellsOf(booking) : []);
  });

  it('frees the time when a booking is declined, canceled or expired and keeps it when confirmed', async () => {
    const { id } = await create(ana(), 'ana-site');
    const first = await seed(id, 1, 'pending', { start: TEN });
    const second = await seed(id, 2, 'pending', { start: TEN + HOUR });
    await store().move(id, first.id, 'confirmed', 'owner', NOW);
    await store().move(id, second.id, 'declined', 'owner', NOW);

    expect(await busy(id)).toEqual(bookingCells(TEN, 60));
    expect(await make(id, record(3, { start: TEN + HOUR }))).toEqual({ outcome: 'created' });
  });

  it('answers not_found for a booking that does not exist or belongs to another site', async () => {
    const first = await create(ana(), 'ana-site');
    const second = await create(bia(), 'bia-site');
    const booking = await seed(first.id, 1, 'pending');

    expect(await store().move(second.id, booking.id, 'confirmed', 'owner', NOW)).toBe('not_found');
    expect(await store().move(first.id, rowId(99), 'confirmed', 'owner', NOW)).toBe('not_found');
    expect(await statusOf(booking.id)).toBe('pending');
    await expect(store().move(first.id, 'not-an-id', 'confirmed', 'owner', NOW)).rejects.toThrow();
  });

  it('does not let the owner answer a request that waited 48 hours, to the millisecond', async () => {
    const { id } = await create(ana(), 'ana-site');
    const late = await seed(id, 1, 'pending', { createdAt: NOW - 48 * HOUR });
    const early = await seed(id, 2, 'pending', {
      createdAt: NOW - 48 * HOUR + 1,
      start: TEN + 2 * HOUR,
    });

    const refused = await store().move(id, late.id, 'confirmed', 'owner', NOW);
    const declined = await store().move(id, late.id, 'declined', 'owner', NOW);
    const accepted = await store().move(id, early.id, 'confirmed', 'owner', NOW);

    expect([refused, declined, accepted]).toEqual(['refused', 'refused', 'moved']);
    expect(await statusOf(late.id)).toBe('pending');
    expect(await statusOf(early.id)).toBe('confirmed');
  });

  it('moves a pending booking to expired only through the system, and only once it waited 48 hours', async () => {
    const { id } = await create(ana(), 'ana-site');
    const waiting = await seed(id, 1, 'pending', { createdAt: NOW - 48 * HOUR + 1 });
    const late = await seed(id, 2, 'pending', {
      createdAt: NOW - 48 * HOUR,
      start: TEN + 2 * HOUR,
    });

    expect(await store().move(id, waiting.id, 'expired', 'system', NOW)).toBe('refused');
    expect(await store().move(id, waiting.id, 'expired', 'owner', NOW)).toBe('refused');
    expect(await store().move(id, late.id, 'expired', 'system', NOW)).toBe('moved');
    expect(await store().move(id, late.id, 'expired', 'system', NOW)).toBe('refused');
    expect(await statusOf(late.id)).toBe('expired');
    expect(await slotsOf(late.id)).toEqual([]);
  });

  const race = async (siteId: string, bookingId: string, targets: BookingStatus[]) =>
    (
      await Promise.all(targets.map((to) => store().move(siteId, bookingId, to, 'owner', NOW)))
    ).sort((a, b) => a.localeCompare(b));

  it('answers same when the owner asks again for the state it already has, also after a race', async () => {
    const { id } = await create(ana(), 'ana-site');
    const booking = await seed(id, 1, 'pending');

    expect(await race(id, booking.id, ['confirmed', 'confirmed', 'confirmed'])).toEqual([
      'moved',
      'same',
      'same',
    ]);
    expect(await statusOf(booking.id)).toBe('confirmed');
  });

  it('lets one of two opposite answers win at the same moment and keeps the quarters consistent', async () => {
    const { id } = await create(ana(), 'ana-site');
    const booking = await seed(id, 1, 'pending');

    expect(await race(id, booking.id, ['confirmed', 'declined'])).toEqual(['moved', 'refused']);
    const final = await statusOf(booking.id);
    expect(await slotsOf(booking.id)).toEqual(final === 'confirmed' ? cellsOf(booking) : []);
  });
});

describe('the hourly sweep', () => {
  it('expires the pending bookings that waited 48 hours and frees their time, leaving the rest alone', async () => {
    const { id } = await create(ana(), 'ana-site');
    const old = await seed(id, 1, 'pending', { createdAt: NOW - 48 * HOUR });
    const young = await seed(id, 2, 'pending', {
      createdAt: NOW - 48 * HOUR + 1,
      start: TEN + 2 * HOUR,
    });
    const kept = await seed(id, 3, 'confirmed', {
      createdAt: NOW - 90 * DAY,
      start: TEN + 4 * HOUR,
    });

    const done = await expireBookings(DB, { now: NOW, size: 100 });

    expect(done).toBe(1);
    expect(await statusOf(old.id)).toBe('expired');
    expect(await slotsOf(old.id)).toEqual([]);
    expect(await statusOf(young.id)).toBe('pending');
    expect(await slotsOf(young.id)).toHaveLength(4);
    expect(await statusOf(kept.id)).toBe('confirmed');
    expect(await expireBookings(DB, { now: NOW, size: 100 })).toBe(0);
  });

  it('works in batches of the size it is given and across sites', async () => {
    const first = await create(ana(), 'ana-site');
    const second = await create(bia(), 'bia-site');
    await seed(first.id, 1, 'pending', { createdAt: 0 });
    await seed(second.id, 2, 'pending', { createdAt: 1, start: TEN + 2 * HOUR });
    await seed(first.id, 3, 'pending', { createdAt: 2, start: TEN + 4 * HOUR });

    expect(await expireBookings(DB, { now: NOW, size: 2 })).toBe(2);
    expect(await expireBookings(DB, { now: NOW, size: 2 })).toBe(1);
    expect(await count('bookings', "status = 'expired'")).toBe(3);
    expect(await count('booking_slots')).toBe(0);
  });

  it('removes bookings 180 days after their date with their quarters, to the millisecond', async () => {
    const { id } = await create(ana(), 'ana-site');
    const cut = NOW - LIMITS.bookingRetentionDays * DAY;
    const gone = await seed(id, 1, 'confirmed', { start: cut - QUARTER * 4 });
    const edge = await seed(id, 2, 'confirmed', { start: cut, minutes: 15 });
    const future = await seed(id, 3, 'pending', { start: TEN + 3 * HOUR });

    const removed = await purgeBookings(DB, { now: NOW, size: 100 });

    expect(removed).toBe(1);
    expect(await statusOf(gone.id)).toBeUndefined();
    expect(await slotsOf(gone.id)).toEqual([]);
    expect(await statusOf(edge.id)).toBe('confirmed');
    expect(await statusOf(future.id)).toBe('pending');
    expect(await count('booking_slots')).toBe(1 + 4);
  });

  it('keeps day 179 and day 180 after the date and removes day 181', async () => {
    const { id } = await create(ana(), 'ana-site');
    const day = (age: number) => NOW - age * DAY;
    const old = await seed(id, 1, 'confirmed', { start: day(181) });
    const edge = await seed(id, 2, 'confirmed', { start: day(180), createdAt: NOW - HOUR });
    const near = await seed(id, 3, 'confirmed', { start: day(179), createdAt: NOW - HOUR });

    expect(await purgeBookings(DB, { now: NOW, size: 100 })).toBe(1);
    expect(await purgeBookings(DB, { now: NOW, size: 100 })).toBe(0);
    expect(await statusOf(old.id)).toBeUndefined();
    expect(await statusOf(edge.id)).toBe('confirmed');
    expect(await statusOf(near.id)).toBe('confirmed');
  });

  it('purges in batches', async () => {
    const { id } = await create(ana(), 'ana-site');
    for (const index of [1, 2, 3]) {
      await seed(id, index, 'declined', { start: Date.UTC(2025, 0, index) });
    }

    expect(await purgeBookings(DB, { now: NOW, size: 2 })).toBe(2);
    expect(await purgeBookings(DB, { now: NOW, size: 2 })).toBe(1);
    await expect(purgeBookings(DB, { now: NOW, size: 0 })).rejects.toThrow();
    await expect(purgeBookings(DB, { now: NOW, size: 501 })).rejects.toThrow();
  });

  it('leaves with the site', async () => {
    const first = await create(ana(), 'ana-site');
    const second = await create(bia(), 'bia-site');
    await seed(first.id, 1, 'confirmed');
    await seed(second.id, 2, 'confirmed', { start: TEN + 4 * HOUR });

    await DB.prepare('delete from sites where id = ?').bind(first.id).run();

    expect(await count('bookings')).toBe(1);
    expect(await count('booking_slots')).toBe(4);
  });
});

describe('what the database refuses by itself', () => {
  const insertSlot = (siteId: string, time: number, bookingId: string) =>
    DB.prepare('insert into booking_slots (site_id, time, booking_id) values (?, ?, ?)')
      .bind(siteId, time, bookingId)
      .run();

  it('refuses a second row for the same site and time, whoever asks', async () => {
    const { id } = await create(ana(), 'ana-site');
    const first = await seed(id, 1, 'confirmed');
    const second = await seed(id, 2, 'confirmed', { start: TEN + 3 * HOUR });

    await expect(insertSlot(id, TEN, second.id)).rejects.toThrow(/UNIQUE/);
    expect(await slotsOf(first.id)).toHaveLength(4);
  });

  it('refuses a time that is not on a quarter, a slot for a missing booking and an unknown status', async () => {
    const { id } = await create(ana(), 'ana-site');
    const booking = await seed(id, 1, 'pending');

    await expect(insertSlot(id, TEN + 1, booking.id)).rejects.toThrow();
    await expect(insertSlot(id, TEN + 8 * HOUR, rowId(99))).rejects.toThrow();
    await expect(
      DB.prepare("update bookings set status = 'done' where id = ?").bind(booking.id).run(),
    ).rejects.toThrow();
    await expect(
      DB.prepare("update bookings set phone = '', email = '' where id = ?").bind(booking.id).run(),
    ).rejects.toThrow();
  });
});
