import { LIMITS } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import {
  countBookings,
  hasBookings,
  listBookingsOfDay,
  listPendingBookings,
  readPanelBooking,
} from '../src/index.ts';
import { SEED_NOW as NOW, seedBooking as seed } from './booking-kit.ts';
import { ana, bia, create, DB, rowId, scope, useDatabase } from './setup.ts';

useDatabase();

const HOUR = 60 * 60 * 1000;
const QUARTER = 15 * 60 * 1000;

const names = (list: { bookings: { name: string }[] }) => list.bookings.map((row) => row.name);

describe('listing the pending requests', () => {
  it('lists only waiting requests of the site, soonest start first', async () => {
    const { id } = await create(ana(), 'ana-site');
    const other = await create(bia(), 'bia-site');
    await seed(id, 1, { start: NOW + 8 * HOUR, name: 'Later' });
    await seed(id, 2, { start: NOW + 2 * HOUR, name: 'Sooner' });
    await seed(id, 3, { status: 'confirmed', start: NOW + 20 * HOUR });
    await seed(id, 4, { status: 'declined' });
    await seed(other.id, 5, { name: 'Other site' });

    const list = await listPendingBookings(scope(), id, NOW);

    expect(names(list)).toEqual(['Sooner', 'Later']);
    expect(list.more).toBe(false);
    expect(list.bookings[0]).toMatchObject({
      id: rowId(2),
      serviceName: 'Consulta',
      minutes: 60,
      status: 'pending',
      phone: '+55 11 91234-5678',
      email: '',
    });
  });

  it('keeps overdue requests the sweep has not reached yet, for the page to show as expired', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, 1, { createdAt: NOW - 49 * HOUR });

    expect((await listPendingBookings(scope(), id, NOW)).bookings).toHaveLength(1);
  });

  it('leaves out requests that started more than 72 hours ago, which the sweep has long closed', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, 1, {
      start: NOW - 72 * HOUR - QUARTER,
      createdAt: NOW - 100 * HOUR,
      name: 'Old',
      minutes: 15,
    });
    await seed(id, 2, {
      start: NOW - 72 * HOUR,
      createdAt: NOW - 49 * HOUR,
      name: 'Kept',
      minutes: 15,
    });

    expect(names(await listPendingBookings(scope(), id, NOW))).toEqual(['Kept']);
  });

  it('cuts the list at one page and says there is more', async () => {
    const { id } = await create(ana(), 'ana-site');
    for (let index = 1; index <= LIMITS.bookingPageSize + 1; index += 1) {
      await seed(id, index, { start: NOW + 5 * HOUR + index * QUARTER, minutes: 15 });
    }

    const list = await listPendingBookings(scope(), id, NOW);

    expect(list.bookings).toHaveLength(LIMITS.bookingPageSize);
    expect(list.more).toBe(true);
  });

  it('refuses a site id that is not a version 7 id', async () => {
    await expect(listPendingBookings(scope(), 'x', NOW)).rejects.toThrow();
  });
});

describe('listing one day', () => {
  it('includes every status inside the range, start inclusive and end exclusive', async () => {
    const { id } = await create(ana(), 'ana-site');
    const from = NOW + 3 * HOUR;
    const to = from + 24 * HOUR;
    await seed(id, 1, { start: from - QUARTER, minutes: 15, name: 'Before' });
    await seed(id, 2, { start: from, minutes: 15, name: 'First' });
    await seed(id, 3, { status: 'canceled', start: to - QUARTER, minutes: 15, name: 'Last' });
    await seed(id, 4, { start: to, minutes: 15, name: 'After' });

    const list = await listBookingsOfDay(scope(), id, { from, to });

    expect(names(list)).toEqual(['First', 'Last']);
    expect(list.bookings[1]?.status).toBe('canceled');
  });

  it('keeps waiting and confirmed bookings when closed ones fill the page, in time order', async () => {
    const { id } = await create(ana(), 'ana-site');
    const from = NOW + 3 * HOUR;
    for (let index = 1; index <= LIMITS.bookingPageSize; index += 1) {
      await seed(id, index, { status: 'declined', start: from + index * QUARTER, minutes: 15 });
    }
    await seed(id, 90, { status: 'confirmed', start: from + 3 * HOUR, minutes: 15, name: 'Late' });
    await seed(id, 91, { start: from + 4 * HOUR, minutes: 15, name: 'Last' });

    const list = await listBookingsOfDay(scope(), id, { from, to: from + 24 * HOUR });

    expect(list.more).toBe(true);
    expect(list.bookings).toHaveLength(LIMITS.bookingPageSize);
    expect(names(list)).toContain('Late');
    expect(names(list)).toContain('Last');
    const starts = list.bookings.map((row) => row.start);
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
  });

  it('never returns another site bookings', async () => {
    const { id } = await create(ana(), 'ana-site');
    const other = await create(bia(), 'bia-site');
    await seed(other.id, 1);

    const list = await listBookingsOfDay(scope(), id, { from: NOW, to: NOW + 24 * HOUR });

    expect(list.bookings).toEqual([]);
  });

  it('refuses an empty, backwards or negative range', async () => {
    const { id } = await create(ana(), 'ana-site');

    for (const range of [
      { from: 10, to: 10 },
      { from: 10, to: 5 },
      { from: -1, to: 5 },
    ]) {
      await expect(listBookingsOfDay(scope(), id, range)).rejects.toThrow();
    }
  });
});

describe('reading one booking', () => {
  it('reads it inside its site only', async () => {
    const { id } = await create(ana(), 'ana-site');
    const other = await create(bia(), 'bia-site');
    await seed(id, 1);

    expect(await readPanelBooking(scope(), id, rowId(1))).toMatchObject({ id: rowId(1) });
    expect(await readPanelBooking(scope(), other.id, rowId(1))).toBeUndefined();
    expect(await readPanelBooking(scope(), id, rowId(2))).toBeUndefined();
  });
});

describe('counting and presence', () => {
  it('counts waiting requests that still hold their time and confirmed bookings ahead', async () => {
    const { id } = await create(ana(), 'ana-site');
    const other = await create(bia(), 'bia-site');
    await seed(id, 1);
    await seed(id, 2, { createdAt: NOW - 48 * HOUR, start: NOW + 8 * HOUR });
    await seed(id, 3, { createdAt: NOW - 48 * HOUR + 1, start: NOW + 9 * HOUR });
    await seed(id, 4, { status: 'confirmed', start: NOW + 12 * HOUR });
    await seed(id, 5, { status: 'confirmed', start: NOW, minutes: 15 });
    await seed(id, 6, { status: 'confirmed', start: NOW - QUARTER, minutes: 15 });
    await seed(id, 7, { status: 'canceled', start: NOW + 15 * HOUR });
    await seed(other.id, 8, { start: NOW + 16 * HOUR });

    expect(await countBookings(scope(), id, NOW)).toEqual({ pending: 2, upcoming: 2 });
  });

  it('only looks at the window where a waiting or upcoming booking can be', async () => {
    const { id } = await create(ana(), 'ana-site');
    const far = NOW + (LIMITS.bookingWindowDays + 2) * 24 * HOUR;
    await seed(id, 1, { status: 'confirmed', start: far, minutes: 15 });
    await seed(id, 2, { status: 'confirmed', start: NOW + 59 * 24 * HOUR, minutes: 15 });

    expect(await countBookings(scope(), id, NOW)).toEqual({ pending: 0, upcoming: 1 });
  });

  it('stops counting each kind at the cap, in the site only', async () => {
    const { id } = await create(ana(), 'ana-site');
    const other = await create(bia(), 'bia-site');
    const insert = (site: string, from: number, status: string, count: number) =>
      DB.prepare(
        `with recursive n(i) as (select 1 union all select i + 1 from n where i < ?)
         insert into bookings (id, site_id, request_id, service_id, service_name, minutes, start_at,
           status, name, phone, email, created_at, updated_at)
         select printf('01890000-0000-7000-8000-%012d', ? + i), ?, printf('request-%08d', ? + i),
           'service001a', 'Consulta', 15, ? + i * ?, ?, 'Ana', '+55 11 91234-5678', '', ?, ? from n`,
      )
        .bind(count, from, site, from, NOW + 2 * HOUR, QUARTER, status, NOW - HOUR, NOW - HOUR)
        .run();
    await insert(id, 1000, 'pending', 120);
    await insert(id, 2000, 'confirmed', 130);
    await insert(id, 3000, 'canceled', 150);
    await insert(other.id, 4000, 'confirmed', 140);

    expect(await countBookings(scope(), id, NOW, 100)).toEqual({ pending: 100, upcoming: 100 });
    expect(await countBookings(scope(), id, NOW)).toEqual({ pending: 120, upcoming: 130 });
    await expect(countBookings(scope(), id, NOW, 0)).rejects.toThrow();
  });

  it('counts zero for a site with no bookings', async () => {
    const { id } = await create(ana(), 'ana-site');

    expect(await countBookings(scope(), id, NOW)).toEqual({ pending: 0, upcoming: 0 });
  });

  it('tells whether the site holds any booking at all', async () => {
    const { id } = await create(ana(), 'ana-site');
    const other = await create(bia(), 'bia-site');
    await seed(other.id, 1, { status: 'declined' });

    expect(await hasBookings(scope(), id)).toBe(false);
    await seed(id, 2, { status: 'expired' });
    expect(await hasBookings(scope(), id)).toBe(true);
  });
});
