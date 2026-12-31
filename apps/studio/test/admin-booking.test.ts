import { bookingCells, LIMITS } from '@marea/schema';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createOtherSiteMember, DB, get, withApp } from './setup.ts';
import { publishPage } from './visitor-kit.ts';
import { messageId } from './contact-kit.ts';
import { actionAt, setupPanel, where } from './panel-kit.ts';

withApp();

const QUARTER = 15 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const ZONE = 'America/Sao_Paulo';
const PAGE = (id: string) => `/admin/${id}/agenda`;
const ACT = (id: string) => `${PAGE(id)}/acao`;

const NOW = Math.floor(Date.UTC(2026, 5, 10, 15) / QUARTER) * QUARTER;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});

const published = (enabled = true, config: object | null = { timeZone: ZONE }) =>
  JSON.stringify({
    apps: { booking: { enabled, config: config ?? {} } },
    sections: [],
  });

const setup = (json: string | null = published()) => setupPanel(json);

interface Seed {
  status?: string;
  start?: number;
  createdAt?: number;
  name?: string;
  phone?: string;
  email?: string;
  minutes?: number;
  service?: string;
}

const seed = async (
  siteId: string,
  index: number,
  {
    status = 'pending',
    start = NOW + 5 * HOUR,
    createdAt = NOW - HOUR,
    name = `Guest ${String(index)}`,
    phone = '+55 11 91234-5678',
    email = '',
    minutes = 60,
    service = 'Consulta',
  }: Seed = {},
) => {
  const id = messageId(index);
  const cells = status === 'pending' || status === 'confirmed' ? bookingCells(start, minutes) : [];
  const row = DB.prepare(
    `insert into bookings
      (id, site_id, request_id, service_id, service_name, minutes, start_at, status, name, phone, email, created_at, updated_at)
     values (?, ?, ?, 'service001a', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(
    id,
    siteId,
    `request-${String(index).padStart(10, '0')}`,
    service,
    minutes,
    start,
    status,
    name,
    phone,
    email,
    createdAt,
    createdAt,
  );
  const holds = cells.map((cell) =>
    DB.prepare('insert into booking_slots (site_id, time, booking_id) values (?, ?, ?)').bind(
      siteId,
      cell,
      id,
    ),
  );
  await DB.batch([row, ...holds]);
};

const rowOf = (index: number) =>
  DB.prepare('select status, updated_at as updatedAt from bookings where id = ?')
    .bind(messageId(index))
    .first<{ status: string; updatedAt: number }>();

const statusOf = async (index: number) => (await rowOf(index))?.status;

const cellsOf = async (index: number) =>
  (
    await DB.prepare('select count(*) as total from booking_slots where booking_id = ?')
      .bind(messageId(index))
      .first<{ total: number }>()
  )?.total;

const act = actionAt(ACT);

const decide = (cookie: string, siteId: string, action: string, index: number, extra = {}) =>
  act(cookie, siteId, { action, bookingId: messageId(index), ...extra });

const press = (cookie: string, siteId: string, action: string, index: number) =>
  decide(cookie, siteId, action, index, action === 'cancel' ? { confirm: 'yes' } : {});

const cancel = (cookie: string, siteId: string, index: number) =>
  decide(cookie, siteId, 'cancel', index, { confirm: 'yes' });

const shown = (start: number) =>
  new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short', timeZone: ZONE }).format(
    start,
  );

describe('agenda module', () => {
  it('shows the menu, the card and the list to the owner and the team', async () => {
    const { cookie, id, team } = await setup();
    await seed(id, 1, { name: 'Ana', phone: '+55 11 91234-5678', email: 'ana@guest.test' });
    await seed(id, 2, { status: 'confirmed', start: NOW + 30 * HOUR });

    for (const who of [cookie, team]) {
      const [home, page] = await Promise.all([get(`/admin/${id}`, who), get(PAGE(id), who)]);
      const html = await page.text();

      const menu = await home.text();
      expect(menu.match(/id="card-booking"/g)).toHaveLength(1);
      expect(menu).toContain(`href="${PAGE(id)}"`);
      expect(page.status).toBe(200);
      expect(html).toContain('Ana');
      expect(html).toContain('+55 11 91234-5678');
      expect(html).toContain('ana@guest.test');
      expect(html).toContain('Consulta, 60 min');
      expect(html).toContain(shown(NOW + 5 * HOUR));
    }
  });

  it('counts only the requests that still hold their time on the home card', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1);
    await seed(id, 2, { createdAt: NOW - 48 * HOUR, start: NOW + 8 * HOUR });
    await seed(id, 3, { status: 'confirmed', start: NOW + 2 * HOUR });
    await seed(id, 4, { status: 'confirmed', start: NOW - 2 * HOUR });
    await seed(id, 5, { status: 'declined' });

    const home = await (await get(`/admin/${id}`, cookie)).text();

    expect(home).toMatch(/Booking requests waiting<\/dt><dd[^>]*>1</);
    expect(home).toMatch(/Confirmed bookings ahead<\/dt><dd[^>]*>1</);
  });

  it('hides the module and every action from finance and from a site without the app', async () => {
    const { cookie, id, finance } = await setup();
    await seed(id, 1);

    for (const action of ['approve', 'decline', 'cancel']) {
      expect((await press(finance, id, action, 1)).status).toBe(404);
    }
    expect((await get(PAGE(id), finance)).status).toBe(404);
    expect(await (await get(`/admin/${id}`, finance)).text()).not.toContain('id="card-booking"');
    expect(await statusOf(1)).toBe('pending');

    await publishPage(id, '{"apps":{},"sections":[]}');
    await DB.prepare('delete from booking_slots').run();
    await DB.prepare('delete from bookings').run();
    expect((await get(PAGE(id), cookie)).status).toBe(404);
    expect((await decide(cookie, id, 'approve', 1)).status).toBe(404);
  });

  it('keeps the module while bookings exist even if the app is off', async () => {
    const { cookie: owner, id } = await setup(published(false));
    await seed(id, 1, { name: 'Ana' });

    const reply = await get(PAGE(id), owner);

    expect(reply.status).toBe(200);
    expect(await reply.text()).toContain('Ana');
  });

  it('answers 404 to a member of another site and never shows its list', async () => {
    const { id } = await setup();
    await seed(id, 1, { name: 'Ana' });
    const { intruder, other } = await createOtherSiteMember();

    expect((await get(PAGE(id), intruder)).status).toBe(404);
    expect((await get(PAGE(id), other.cookie)).status).toBe(404);
    expect((await decide(other.cookie, id, 'approve', 1)).status).toBe(404);
    expect(await statusOf(1)).toBe('pending');
  });

  it('shows the empty states', async () => {
    const { cookie, id } = await setup();

    const html = await (await get(PAGE(id), cookie)).text();

    expect(html).toContain('No request is waiting for you.');
    expect(html).toContain('No bookings on this day.');
  });

  it('lists one day in the site time zone, moves between days and ignores a bad day', async () => {
    const { cookie, id } = await setup();
    const late = Date.UTC(2026, 5, 12, 2, 30);
    await seed(id, 1, { status: 'confirmed', start: late, name: 'Late guest' });
    await seed(id, 2, { status: 'confirmed', start: NOW + 5 * HOUR, name: 'Today guest' });

    const today = await (await get(PAGE(id), cookie)).text();
    const eleventh = await (await get(`${PAGE(id)}?dia=2026-06-11`, cookie)).text();

    expect(today).toContain('Schedule for Jun 10, 2026');
    expect(today).toContain('Today guest');
    expect(today).not.toContain('Late guest');
    expect(eleventh).toContain('Schedule for Jun 11, 2026');
    expect(eleventh).toContain('Late guest');
    expect(eleventh).toContain(`${PAGE(id)}?dia=2026-06-10`);
    expect(eleventh).toContain(`${PAGE(id)}?dia=2026-06-12`);
    expect(eleventh).not.toContain('Today guest');
    for (const bad of ['2026-02-30', 'tomorrow', '2026-6-1', '']) {
      const page = await get(`${PAGE(id)}?dia=${bad}`, cookie);

      expect(page.status).toBe(200);
      expect(await page.text()).toContain('Schedule for Jun 10, 2026');
    }
  });

  it.each(['1969-12-31', '0001-01-01', '2019-12-31', '2101-01-01', '9999-12-31', '-001-01-01'])(
    'treats the day %s as today instead of failing',
    async (day) => {
      const { cookie, id } = await setup();

      const page = await get(`${PAGE(id)}?dia=${day}`, cookie);

      expect(page.status).toBe(200);
      expect(await page.text()).toContain('Schedule for Jun 10, 2026');
    },
  );

  it('stops offering a step past the first and the last day it accepts', async () => {
    const { cookie, id } = await setup();

    const first = await (await get(`${PAGE(id)}?dia=2020-01-01`, cookie)).text();
    const last = await (await get(`${PAGE(id)}?dia=2100-12-31`, cookie)).text();

    expect(first).toContain('Schedule for Jan 1, 2020');
    expect(first).not.toContain('Previous day');
    expect(first).toContain('Next day');
    expect(last).toContain('Schedule for Dec 31, 2100');
    expect(last).not.toContain('Next day');
    expect(last).toContain('Previous day');
  });

  it('shows a past day and keeps its bookings read only when they are closed', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1, { status: 'declined', start: NOW - 30 * HOUR, name: 'Old guest' });

    const html = await (await get(`${PAGE(id)}?dia=2026-06-09`, cookie)).text();

    expect(html).toContain('Old guest');
    expect(html).toContain('Declined');
    expect(html).not.toContain('Approve');
    expect(html).not.toContain('Cancel booking');
  });

  it('shows at most one page of bookings and says so', async () => {
    const { cookie, id } = await setup();
    for (let index = 1; index <= LIMITS.bookingPageSize + 1; index += 1) {
      await seed(id, index, { start: NOW + 5 * HOUR + index * QUARTER, minutes: 15 });
    }

    const html = await (await get(PAGE(id), cookie)).text();

    expect(html).toContain(`Showing only the first ${String(LIMITS.bookingPageSize)}.`);
    expect(html).toContain('Guest 50<');
    expect(html).not.toContain('Guest 51<');
  });
});

describe('talking to the client', () => {
  const link = (html: string) => /href="(https:\/\/wa\.me\/[^"]*)"/.exec(html)?.[1] ?? '';

  it('builds a wa.me link from the digits only and encodes the message', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1, { name: 'Ana & "Zé" <b>x</b>', phone: '+55 (11) 91234-5678' });

    const html = await (await get(PAGE(id), cookie)).text();
    const href = link(html);
    const [base, query] = href.replaceAll('&amp;', '&').split('?text=');

    expect(base).toBe('https://wa.me/5511912345678');
    expect(decodeURIComponent(query ?? '')).toContain('Ana & "Zé" <b>x</b>');
    expect(query).not.toMatch(/[ <>"&]/u);
    expect(html).not.toContain('<b>x</b>');
    expect(html).toMatch(/<a href="https:\/\/wa\.me\/[^"]*"[^>]*rel="noopener noreferrer"/u);
    expect(html).toMatch(/target="_blank"/u);
  });

  it('links the number the form saved with its country code', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1, { phone: '+5511988887777' });

    const html = await (await get(PAGE(id), cookie)).text();

    expect(link(html)).toMatch(/^https:\/\/wa\.me\/5511988887777\?text=/u);
    expect(html).toContain('+5511988887777');
  });

  it('still adds 55 to a local Brazilian number saved before the country field, only on a Brazilian agenda', async () => {
    const brazil = await setup();
    await seed(brazil.id, 1, { phone: '(11) 98888-7777' });
    const peru = await createOtherSiteMember();
    await publishPage(peru.other.id, published(true, { timeZone: 'America/Lima' }));
    await seed(peru.other.id, 2, { phone: '(51) 98765-4321' });

    const inBrazil = await (await get(PAGE(brazil.id), brazil.cookie)).text();
    const inPeru = await (await get(PAGE(peru.other.id), peru.other.cookie)).text();

    expect(link(inBrazil)).toMatch(/^https:\/\/wa\.me\/5511988887777\?text=/u);
    expect(inPeru).not.toContain('wa.me');
    expect(inPeru).toContain('(51) 98765-4321');
  });

  it('links a number with a plus or 00 whatever the zone is', async () => {
    const { cookie, id } = await setup(published(true, { timeZone: 'America/Lima' }));
    await seed(id, 1, { phone: '+51 987 654 321' });
    await seed(id, 2, { phone: '0055 11 98888-7777', start: NOW + 7 * HOUR });

    const html = await (await get(PAGE(id), cookie)).text();

    expect(html).toContain('https://wa.me/51987654321?text=');
    expect(html).toContain('https://wa.me/5511988887777?text=');
  });

  it('leaves the time out of the text when the agenda has no zone', async () => {
    const { cookie, id } = await setup(published(true, null));
    await seed(id, 1, { name: 'Ana', phone: '+55 11 91234-5678' });
    await seed(id, 2, { phone: '(11) 98888-7777', start: NOW + 7 * HOUR });

    const html = await (await get(PAGE(id), cookie)).text();
    const text = new URL(link(html)).searchParams.get('text') ?? '';

    expect(text).toBe('Hi Ana! About your booking for Consulta.');
    expect(html).not.toContain('wa.me/5511988887777');
    expect(html).toContain('(11) 98888-7777');
  });

  it('puts the time in the text when the zone is known', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1, { name: 'Ana', phone: '+55 11 91234-5678' });

    const html = await (await get(PAGE(id), cookie)).text();
    const text = new URL(link(html).replaceAll('&amp;', '&')).searchParams.get('text') ?? '';

    expect(text).toBe(`Hi Ana! About your booking for Consulta on ${shown(NOW + 5 * HOUR)}.`);
  });

  it('offers no link when the phone is not usable or there is only an e-mail', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1, { phone: '', email: 'only@guest.test' });
    await seed(id, 2, { phone: '0123', start: NOW + 6 * HOUR });
    await seed(id, 3, { phone: 'javascript:alert(1)', start: NOW + 7 * HOUR });

    const html = await (await get(PAGE(id), cookie)).text();

    expect(html).not.toContain('wa.me');
    expect(html).not.toContain('href="javascript');
  });
});

describe('approving, declining and canceling', () => {
  it('approves a waiting request and answers back to the list', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1);

    const answer = await decide(cookie, id, 'approve', 1);

    expect(where(answer)).toBe(`${PAGE(id)}?feito=1`);
    expect(await statusOf(1)).toBe('confirmed');
    expect(await cellsOf(1)).toBe(4);
  });

  it('declines a waiting request and frees its time', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1);

    const done = await decide(cookie, id, 'decline', 1);

    expect(where(done)).toBe(`${PAGE(id)}?feito=1`);
    expect(await statusOf(1)).toBe('declined');
    expect(await cellsOf(1)).toBe(0);
  });

  it('cancels a confirmed booking with the confirmation and frees its time', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1, { status: 'confirmed' });

    const done = await cancel(cookie, id, 1);

    expect(where(done)).toBe(`${PAGE(id)}?feito=1`);
    expect(await statusOf(1)).toBe('canceled');
    expect(await cellsOf(1)).toBe(0);
  });

  it('refuses to cancel without the confirmation', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1, { status: 'confirmed' });

    for (const extra of [{}, { confirm: 'no' }, { confirm: '' }]) {
      const answer = await decide(cookie, id, 'cancel', 1, extra);

      expect(where(answer)).toContain('erro=request.invalid');
    }
    expect(await statusOf(1)).toBe('confirmed');
    expect(await cellsOf(1)).toBe(4);
  });

  it.each([
    ['approve', 'pending', 'confirmed'],
    ['decline', 'pending', 'declined'],
    ['cancel', 'confirmed', 'canceled'],
  ])('lets the owner and the team %s a %s booking', async (action, from, to) => {
    const { cookie, id, team } = await setup();
    await seed(id, 1, { status: from });
    await seed(id, 2, { status: from, start: NOW + 9 * HOUR });

    const first = await press(cookie, id, action, 1);
    const second = await press(team, id, action, 2);

    expect(where(first)).toBe(`${PAGE(id)}?feito=1`);
    expect(where(second)).toBe(`${PAGE(id)}?feito=1`);
    expect(await statusOf(1)).toBe(to);
    expect(await statusOf(2)).toBe(to);
  });

  it.each([
    ['approve', 'declined'],
    ['approve', 'canceled'],
    ['decline', 'confirmed'],
    ['decline', 'canceled'],
    ['cancel', 'pending'],
    ['cancel', 'declined'],
  ])('refuses to %s a %s booking and answers with a stable code', async (action, from) => {
    const { cookie, id } = await setup();
    await seed(id, 1, { status: from });
    const before = await rowOf(1);

    const answer = await press(cookie, id, action, 1);
    const refreshed = await get(where(answer), cookie);

    expect(where(answer)).toContain('erro=booking.changed');
    expect(await rowOf(1)).toEqual(before);
    expect(refreshed.status).toBe(200);
  });

  it('turns a repeated click into a single change', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1);

    const first = await decide(cookie, id, 'approve', 1);
    const afterFirst = await rowOf(1);
    vi.setSystemTime(NOW + HOUR);
    const second = await decide(cookie, id, 'approve', 1);

    expect(where(first)).toBe(`${PAGE(id)}?feito=1`);
    expect(where(second)).toBe(`${PAGE(id)}?feito=1`);
    expect(await rowOf(1)).toEqual(afterFirst);
    expect(await cellsOf(1)).toBe(4);
  });

  it('repeats a decline and a cancel safely too', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1);
    await seed(id, 2, { status: 'confirmed', start: NOW + 9 * HOUR });

    for (let round = 0; round < 2; round += 1) {
      expect(where(await decide(cookie, id, 'decline', 1))).toBe(`${PAGE(id)}?feito=1`);
      expect(where(await cancel(cookie, id, 2))).toBe(`${PAGE(id)}?feito=1`);
    }
    expect(await statusOf(1)).toBe('declined');
    expect(await statusOf(2)).toBe('canceled');
  });

  it('lets only one of two people who answer at the same moment win', async () => {
    const { cookie, id, team } = await setup();
    await seed(id, 1);

    const [approve, decline] = await Promise.all([
      decide(cookie, id, 'approve', 1),
      decide(team, id, 'decline', 1),
    ]);

    const wins = [approve, decline].filter((answer) => where(answer).includes('feito=1'));
    const status = await statusOf(1);
    expect(wins).toHaveLength(1);
    expect([approve, decline].map(where).join(' ')).toContain('erro=booking.changed');
    expect(await cellsOf(1)).toBe(status === 'confirmed' ? 4 : 0);
  });

  it('answers 404 for another site booking and for an id that does not exist', async () => {
    const { cookie, id } = await setup();
    const { other } = await createOtherSiteMember();
    await publishPage(other.id, published());
    await seed(other.id, 1);

    const crossed = await decide(cookie, id, 'approve', 1);
    const missing = await decide(cookie, id, 'approve', 2);

    expect(crossed.status).toBe(404);
    expect(missing.status).toBe(404);
    expect(await statusOf(1)).toBe('pending');
    expect(await cellsOf(1)).toBe(4);
  });

  it.each([
    [{ action: 'approve' }],
    [{ action: 'approve', bookingId: 'nope' }],
    [{ action: 'approve', bookingId: messageId(1).toUpperCase().replace('7000', '4000') }],
    [{ action: 'delete', bookingId: messageId(1) }],
    [{ action: 'approve', bookingId: messageId(1), status: 'confirmed' }],
    [{ action: 'approve', bookingId: `${messageId(1)}x` }],
    [{}],
  ])('rejects the input %j and changes nothing', async (fields) => {
    const { cookie, id } = await setup();
    await seed(id, 1);

    const answer = await act(cookie, id, fields);

    expect(where(answer)).toContain('erro=request.invalid');
    expect(await statusOf(1)).toBe('pending');
  });

  it('keeps the chosen day when it answers and drops a bad day', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1);

    const kept = await decide(cookie, id, 'approve', 1, { dia: '2026-06-11' });
    const dropped = await decide(cookie, id, 'approve', 1, { dia: '2026-13-40' });

    expect(where(kept)).toBe(`${PAGE(id)}?feito=1&dia=2026-06-11`);
    expect(where(dropped)).toBe(`${PAGE(id)}?feito=1`);
  });

  it('never writes guest data to the logs', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1, {
      name: 'Secret Name',
      phone: '+55 11 90000-1111',
      email: 'secret@guest.test',
    });
    const spies = [
      vi.spyOn(console, 'log'),
      vi.spyOn(console, 'info'),
      vi.spyOn(console, 'warn'),
      vi.spyOn(console, 'error'),
    ];

    await get(PAGE(id), cookie);
    await decide(cookie, id, 'approve', 1);
    await decide(cookie, id, 'decline', 1);

    const logged = JSON.stringify(spies.flatMap((spy) => spy.mock.calls));
    expect(logged).not.toContain('Secret Name');
    expect(logged).not.toContain('90000-1111');
    expect(logged).not.toContain('secret@guest.test');
  });
});

describe('the start time and the 48 hours', () => {
  it('refuses to approve a request whose start time has passed, even by one quarter', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1, { start: NOW - QUARTER, minutes: 15 });
    await seed(id, 2, { start: NOW, minutes: 15 });
    await seed(id, 3, { start: NOW + QUARTER, minutes: 15 });

    const past = await decide(cookie, id, 'approve', 1);
    const now = await decide(cookie, id, 'approve', 2);
    const next = await decide(cookie, id, 'approve', 3);

    expect(where(past)).toContain('erro=booking.start_passed');
    expect(where(now)).toContain('erro=booking.start_passed');
    expect(where(next)).toBe(`${PAGE(id)}?feito=1`);
    expect(await statusOf(1)).toBe('pending');
    expect(await statusOf(2)).toBe('pending');
    expect(await statusOf(3)).toBe('confirmed');
  });

  it('still lets the owner decline a passed request and cancel a passed booking', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1, { start: NOW - 3 * HOUR });
    await seed(id, 2, { status: 'confirmed', start: NOW - 6 * HOUR, minutes: 15 });

    const declined = await decide(cookie, id, 'decline', 1);
    const canceled = await cancel(cookie, id, 2);

    expect(where(declined)).toBe(`${PAGE(id)}?feito=1`);
    expect(where(canceled)).toBe(`${PAGE(id)}?feito=1`);
  });

  it('shows a passed request without the approve button and with the reason', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1, { start: NOW - HOUR });

    const html = await (await get(PAGE(id), cookie)).text();

    expect(html).toContain('can no longer be approved');
    expect(html).not.toContain('>Approve<');
    expect(html).toContain('>Decline<');
  });

  it.each(['approve', 'decline', 'cancel'])(
    'refuses to %s a request that waited exactly 48 hours',
    async (action) => {
      const { cookie, id } = await setup();
      await seed(id, 1, { createdAt: NOW - 48 * HOUR });

      const answer = await press(cookie, id, action, 1);

      expect(where(answer)).toContain('erro=booking.expired');
      expect(await statusOf(1)).toBe('pending');
    },
  );

  it('still answers a request that is one millisecond short of 48 hours', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1, { createdAt: NOW - 48 * HOUR + 1 });

    const answer = await decide(cookie, id, 'approve', 1);

    expect(where(answer)).toBe(`${PAGE(id)}?feito=1`);
    expect(await statusOf(1)).toBe('confirmed');
  });

  it('treats a booking the hourly job already expired the same way', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1, { status: 'expired', createdAt: NOW - 60 * HOUR });

    for (const action of ['approve', 'decline', 'cancel']) {
      const answer = await press(cookie, id, action, 1);

      expect(where(answer)).toContain('erro=booking.expired');
    }
    expect(await statusOf(1)).toBe('expired');
  });

  it('shows an overdue request as expired with no buttons', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1, { createdAt: NOW - 50 * HOUR });

    const html = await (await get(PAGE(id), cookie)).text();

    expect(html).toContain('Expired');
    expect(html).toContain('expired after 48 hours without an answer');
    expect(html).not.toContain('>Approve<');
    expect(html).not.toContain('>Decline<');
  });

  it('shows the translated refusal and a refreshed list after a stale click', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1);
    await decide(cookie, id, 'decline', 1);

    const stale = await decide(cookie, id, 'approve', 1);
    const html = await (await get(where(stale), cookie)).text();

    expect(html).toContain('role="alert"');
    expect(html).toContain('This booking changed since you opened the list.');
    expect(html).toContain('Declined');
  });
});

describe('recent sign-in for destructive booking actions', () => {
  it('sends an old session back to sign in and keeps a cancel and a decline undone', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1);
    await seed(id, 2, { status: 'confirmed', start: NOW + 9 * HOUR });
    vi.setSystemTime(NOW + 16 * 60_000);

    const declined = await decide(cookie, id, 'decline', 1);
    const canceled = await cancel(cookie, id, 2);

    expect(where(declined)).toBe('/entrar?reauth=1');
    expect(where(canceled)).toBe('/entrar?reauth=1');
    expect(await statusOf(1)).toBe('pending');
    expect(await statusOf(2)).toBe('confirmed');
  });

  it('still lets an old session approve a waiting request', async () => {
    const { cookie, id } = await setup();
    await seed(id, 1, { start: NOW + 9 * HOUR });
    vi.setSystemTime(NOW + 16 * 60_000);

    expect(where(await decide(cookie, id, 'approve', 1))).toBe(`${PAGE(id)}?feito=1`);
    expect(await statusOf(1)).toBe('confirmed');
  });

  it('answers 404 to a member of another site on a fresh session', async () => {
    const { id } = await setup();
    await seed(id, 1, { status: 'confirmed', start: NOW + 9 * HOUR });
    const { intruder } = await createOtherSiteMember();

    expect((await cancel(intruder, id, 1)).status).toBe(404);
    expect(await statusOf(1)).toBe('confirmed');
  });
});
