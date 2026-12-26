import { afterEach, describe, expect, it, vi } from 'vitest';
import { VISITOR_REQUESTS_PER_DAY } from '../app/admin/privacy-panel.server.ts';
import { messageId, seedMessage } from './contact-kit.ts';
import { metered } from './d1-meter.ts';
import { setupPanel, where } from './panel-kit.ts';
import { createOtherSiteMember, DB, get, post, useApp } from './setup.ts';

useApp();

const PAGE = (id: string) => `/admin/${id}/privacidade`;
const EXPORT = (id: string) => `${PAGE(id)}/baixar`;
const ERASE = (id: string) => `${PAGE(id)}/apagar`;
const QUARTER = 15 * 60_000;
const VISITOR = 'visitor@example.test';
const READ_BUDGET = 60;
const WRITE_BUDGET = 15;
const START_AT = Math.floor(Date.UTC(2026, 5, 10, 12) / QUARTER) * QUARTER;

const seedContact = (siteId: string, index: number, email: string) =>
  DB.prepare(
    `insert into mailing_contacts (id, site_id, request_id, email, consent_text, consent_version, consented_at)
     values (?, ?, ?, ?, 'I agree.', '0123456789abcdef', 1000000)`,
  )
    .bind(messageId(index), siteId, `request-${String(index).padStart(8, '0')}`, email)
    .run();

const seedBooking = (siteId: string, index: number, email: string) =>
  DB.batch([
    DB.prepare(
      `insert into bookings (id, site_id, request_id, service_id, service_name, minutes, start_at, status, name, phone, email, created_at, updated_at)
       values (?, ?, ?, 'service001a', 'Consulta', 15, ?, 'confirmed', 'Guest', '', ?, 0, 0)`,
    ).bind(
      messageId(index),
      siteId,
      `request-${String(index).padStart(8, '0')}`,
      START_AT + index * QUARTER,
      email,
    ),
    DB.prepare('insert into booking_slots (site_id, time, booking_id) values (?, ?, ?)').bind(
      siteId,
      START_AT + index * QUARTER,
      messageId(index),
    ),
  ]);

async function seedVisitor() {
  const world = await setupPanel('{"apps":{},"sections":[]}');
  await seedContact(world.id, 1, VISITOR);
  await seedContact(world.id, 2, 'someone@example.test');
  await seedBooking(world.id, 1, VISITOR);
  await seedBooking(world.id, 2, 'someone@example.test');
  await seedMessage(world.id, 1, { answers: { field000001: 'Ana', field000002: VISITOR } });
  await seedMessage(world.id, 2, {
    answers: { field000001: 'Bob', field000002: 'bob@example.test' },
  });
  return world;
}

const rows = async (table: string) =>
  (await DB.prepare(`select count(*) as total from ${table}`).first<{ total: number }>())?.total;

const find = (cookie: string, siteId: string, fields: Record<string, string>) =>
  post(PAGE(siteId), fields, { cookie });

afterEach(() => {
  vi.useRealTimers();
});

describe('visitor data page', () => {
  it('is for the owner only, with a card on the home page', async () => {
    const { cookie, id, team, finance } = await seedVisitor();

    const page = await get(PAGE(id), cookie);
    const home = await (await get(`/admin/${id}`, cookie)).text();

    expect(page.status).toBe(200);
    expect(await page.text()).toContain('Visitor data');
    expect(home).toContain('id="card-visitor-data"');
    for (const who of [team, finance]) {
      expect((await get(PAGE(id), who)).status).toBe(404);
      expect((await find(who, id, { email: VISITOR })).status).toBe(404);
      expect((await post(EXPORT(id), { email: VISITOR }, { cookie: who })).status).toBe(404);
      expect(
        (await post(ERASE(id), { email: VISITOR, confirm: 'yes' }, { cookie: who })).status,
      ).toBe(404);
      expect(await (await get(`/admin/${id}`, who)).text()).not.toContain('card-visitor-data');
    }
    expect(await rows('mailing_contacts')).toBe(2);
  });

  it('shows the retention periods that the jobs apply', async () => {
    const { cookie, id } = await seedVisitor();

    const html = await (await get(PAGE(id), cookie)).text();

    expect(html).toContain('Messages are kept 180 days, bookings 180 days after their date');
    expect(html).toContain('statistics 190 days');
  });

  it('counts what it holds for the visitor without showing it', async () => {
    const { cookie, id } = await seedVisitor();

    const html = await (await find(cookie, id, { email: ` ${VISITOR.toUpperCase()} ` })).text();

    expect(html).toMatch(/E-mail list<\/dt><dd[^>]*>1</);
    expect(html).toMatch(/Bookings<\/dt><dd[^>]*>1</);
    expect(html).toMatch(/Messages<\/dt><dd[^>]*>1</);
    expect(html).toMatch(/Testimonials<\/dt><dd[^>]*>0</);
    expect(html).toContain(EXPORT(id));
    expect(html).toContain(ERASE(id));
    expect(html).not.toContain('someone@example.test');
  });

  it('says so when nothing is found, with no download and no delete', async () => {
    const { cookie, id } = await seedVisitor();

    const html = await (await find(cookie, id, { email: 'nobody@example.test' })).text();

    expect(html).toContain('Nothing found for this visitor.');
    expect(html).not.toContain(ERASE(id));
  });

  it('refuses an empty search, a bad e-mail, a short phone and unknown fields', async () => {
    const { cookie, id } = await seedVisitor();

    for (const fields of [{}, { email: '' }, { email: 'nope' }, { phone: '12' }, { other: 'x' }]) {
      const html = await (await find(cookie, id, fields)).text();

      expect(html).toContain('data-error="request.invalid"');
    }
  });

  it('stops after the daily number of requests for the site', async () => {
    const { cookie, id } = await seedVisitor();

    for (let index = 0; index < VISITOR_REQUESTS_PER_DAY; index += 1) {
      expect(await (await find(cookie, id, { email: VISITOR })).text()).not.toContain('data-error');
    }
    const html = await (await find(cookie, id, { email: VISITOR })).text();

    expect(html).toContain('data-error="request.rate_limited"');
  });
});

describe('export of the data of a visitor', () => {
  it('downloads JSON with only that visitor, never cached', async () => {
    const { cookie, id } = await seedVisitor();

    const response = await post(EXPORT(id), { email: VISITOR }, { cookie });
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(response.headers.get('content-disposition')).toContain('attachment');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(body).toContain(VISITOR);
    expect(body).not.toContain('someone@example.test');
    expect(body).not.toContain('bob@example.test');
    const data = JSON.parse(body) as {
      mailing: unknown[];
      bookings: unknown[];
      messages: unknown[];
    };
    expect([data.mailing.length, data.bookings.length, data.messages.length]).toEqual([1, 1, 1]);
  });

  it('goes back to the page with an error when the search is not valid', async () => {
    const { cookie, id } = await seedVisitor();

    const response = await post(EXPORT(id), { email: 'nope' }, { cookie });

    expect(response.status).toBe(302);
    expect(where(response)).toBe(`${PAGE(id)}?erro=request.invalid`);
  });

  it('gives nothing of this site to another tenant', async () => {
    const { id } = await seedVisitor();
    const { other, intruder } = await createOtherSiteMember();

    for (const cookie of [other.cookie, intruder]) {
      expect((await get(PAGE(id), cookie)).status).toBe(404);
      expect((await find(cookie, id, { email: VISITOR })).status).toBe(404);
      expect((await post(EXPORT(id), { email: VISITOR }, { cookie })).status).toBe(404);
      expect((await post(ERASE(id), { email: VISITOR, confirm: 'yes' }, { cookie })).status).toBe(
        404,
      );
    }
    expect(await rows('mailing_contacts')).toBe(2);
  });
});

describe('deleting the data of a visitor', () => {
  it('removes only that visitor, after the confirmation, and frees the booking times', async () => {
    const { cookie, id } = await seedVisitor();

    const response = await post(ERASE(id), { email: VISITOR, confirm: 'yes' }, { cookie });

    expect(where(response)).toBe(`${PAGE(id)}?feito=1`);
    expect(
      (await DB.prepare('select email from mailing_contacts').all<{ email: string }>()).results,
    ).toEqual([{ email: 'someone@example.test' }]);
    expect(await rows('bookings')).toBe(1);
    expect(await rows('booking_slots')).toBe(1);
    expect(await rows('form_messages')).toBe(1);
  });

  it('does nothing without the confirmation and does nothing twice', async () => {
    const { cookie, id } = await seedVisitor();

    const unconfirmed = await post(ERASE(id), { email: VISITOR }, { cookie });
    const wrong = await post(ERASE(id), { email: VISITOR, confirm: 'no' }, { cookie });

    expect(where(unconfirmed)).toBe(`${PAGE(id)}?erro=request.invalid`);
    expect(where(wrong)).toBe(`${PAGE(id)}?erro=request.invalid`);
    expect(await rows('mailing_contacts')).toBe(2);
    await post(ERASE(id), { email: VISITOR, confirm: 'yes' }, { cookie });
    const again = await post(ERASE(id), { email: VISITOR, confirm: 'yes' }, { cookie });
    expect(where(again)).toBe(`${PAGE(id)}?feito=1`);
    expect(await rows('mailing_contacts')).toBe(1);
  });

  it('needs a recent sign-in', async () => {
    const { cookie, id } = await seedVisitor();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 15 * 60_000 + 1000);

    const response = await post(ERASE(id), { email: VISITOR, confirm: 'yes' }, { cookie });

    expect(response.headers.get('x-remix-reload-document')).toBe('true');
    expect(await rows('mailing_contacts')).toBe(2);
  });
});

describe('cost on the free database', () => {
  it('reads and writes a small number of rows to find and to delete one visitor', async () => {
    const { cookie, id } = await seedVisitor();

    const lookup = await metered(async () => {
      expect((await find(cookie, id, { email: VISITOR })).status).toBe(200);
    });
    const erase = await metered(async () => {
      expect((await post(ERASE(id), { email: VISITOR, confirm: 'yes' }, { cookie })).status).toBe(
        302,
      );
    });

    expect(lookup.read).toBeLessThanOrEqual(READ_BUDGET);
    expect(erase.written).toBeLessThanOrEqual(WRITE_BUDGET);
  });
});
