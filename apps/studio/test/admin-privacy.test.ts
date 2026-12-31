import { afterEach, describe, expect, it, vi } from 'vitest';
import { VISITOR_REQUESTS_PER_DAY } from '../app/admin/privacy-panel.server.ts';
import { messageId, seedMessage } from './contact-kit.ts';
import { metered } from './d1-meter.ts';
import { setupPanel, where } from './panel-kit.ts';
import {
  createOtherSiteMember,
  DB,
  get,
  ORIGIN,
  post,
  postBody,
  seedSubscriber,
  SUBSCRIBER,
  withApp,
} from './setup.ts';

withApp();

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

const erase = (
  cookie: string,
  siteId: string,
  fields: Record<string, string>,
  picks: readonly string[],
) =>
  postBody(
    ERASE(siteId),
    cookie,
    new URLSearchParams([...Object.entries(fields), ...picks.map((pick) => ['pick', pick])]),
    ORIGIN,
    'application/x-www-form-urlencoded',
  );

const OWN = [`mailing:${messageId(1)}`, `bookings:${messageId(1)}`, `messages:${messageId(1)}`];

const later = () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.now() + 15 * 60_000 + 1000);
};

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
      expect((await erase(who, id, { email: VISITOR, confirm: 'yes' }, OWN)).status).toBe(404);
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

  it('lists each row of the visitor to pick, with none picked, and not the others', async () => {
    const { cookie, id } = await seedVisitor();

    const html = await (await find(cookie, id, { email: ` ${VISITOR.toUpperCase()} ` })).text();

    expect(html.match(/name="pick"/g)).toHaveLength(3);
    expect(html).not.toMatch(/name="pick"[^>]*checked/u);
    for (const pick of OWN) expect(html).toContain(`value="${pick}"`);
    expect(html).toContain(EXPORT(id));
    expect(html).toContain(ERASE(id));
    expect(html).not.toContain('someone@example.test');
    expect(html).toContain('Only checked rows are deleted');
  });

  it('says so when nothing is found, with no download and no delete', async () => {
    const { cookie, id } = await seedVisitor();

    const html = await (await find(cookie, id, { email: 'nobody@example.test' })).text();

    expect(html).toContain('Nothing found for this visitor.');
    expect(html).not.toContain(ERASE(id));
  });

  it('refuses an empty search, a bad e-mail, a short phone, a bad page and unknown fields', async () => {
    const { cookie, id } = await seedVisitor();

    for (const fields of [
      {},
      { email: '' },
      { email: 'nope' },
      { phone: '12' },
      { email: VISITOR, page: '50' },
      { email: VISITOR, page: 'x' },
      { other: 'x' },
    ]) {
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

  it('asks for a fresh sign-in before showing the page or doing anything', async () => {
    const { cookie, id } = await seedVisitor();
    later();

    for (const answer of [
      await get(PAGE(id), cookie),
      await find(cookie, id, { email: VISITOR }),
      await post(EXPORT(id), { email: VISITOR }, { cookie }),
      await erase(cookie, id, { email: VISITOR, confirm: 'yes' }, OWN),
    ]) {
      expect(answer.headers.get('x-remix-reload-document')).toBe('true');
    }
    expect(await rows('mailing_contacts')).toBe(2);
  });
});

describe('plan subscribers', () => {
  const OTHER = '01890000-0000-7000-8000-0000000000b2';

  it('lists them, keeps a live subscription and deletes a canceled one with a note about Asaas', async () => {
    const { cookie, id } = await seedVisitor();
    await seedSubscriber(id, 'active', SUBSCRIBER, 'sub_1');
    await seedSubscriber(id, 'canceled', OTHER, 'sub_2');

    const html = await (await find(cookie, id, { name: 'caio' })).text();
    const done = await erase(cookie, id, { name: 'caio', confirm: 'yes' }, [
      `subscribers:${SUBSCRIBER}`,
      `subscribers:${OTHER}`,
    ]);

    expect(html).toContain('Plan subscribers');
    expect(html).toContain('Only canceled subscribers can be deleted.');
    expect(html).toContain('Asaas keeps its own copy');
    const locked = (html.match(/<input[^>]*>/gu) ?? []).filter(
      (tag) => tag.includes('name="pick"') && tag.includes('disabled'),
    );
    expect(locked).toHaveLength(1);
    expect(locked[0]).toContain(`value="subscribers:${SUBSCRIBER}"`);
    expect(where(done)).toContain('apagados=1');
    expect(where(done)).toContain('mantidos=1');
    expect(where(done)).toContain('assinantes=1');
    expect(await rows('subscribers')).toBe(1);
  });
});

describe('export of the data of a visitor', () => {
  it('downloads JSON of the page with only that visitor, never cached', async () => {
    const { cookie, id } = await seedVisitor();

    const response = await post(EXPORT(id), { email: VISITOR }, { cookie });
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(response.headers.get('content-disposition')).toContain('visitor-data-1.json');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(body).toContain(VISITOR);
    expect(body).not.toContain('someone@example.test');
    expect(body).not.toContain('bob@example.test');
    const data = JSON.parse(body) as {
      page: number;
      more: boolean;
      mailing: unknown[];
      bookings: unknown[];
      messages: unknown[];
    };
    expect([data.mailing.length, data.bookings.length, data.messages.length]).toEqual([1, 1, 1]);
    expect([data.page, data.more]).toEqual([1, false]);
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
      expect((await erase(cookie, id, { email: VISITOR, confirm: 'yes' }, OWN)).status).toBe(404);
    }
    expect(await rows('mailing_contacts')).toBe(2);
  });
});

describe('deleting the data of a visitor', () => {
  it('removes only the rows that were checked, after the confirmation, and frees the booking times', async () => {
    const { cookie, id } = await seedVisitor();

    const response = await erase(cookie, id, { email: VISITOR, confirm: 'yes' }, [
      `mailing:${messageId(1)}`,
      `bookings:${messageId(1)}`,
    ]);

    expect(where(response)).toContain(`${PAGE(id)}?feito=1&apagados=2`);
    expect(
      (await DB.prepare('select email from mailing_contacts').all<{ email: string }>()).results,
    ).toEqual([{ email: 'someone@example.test' }]);
    expect(await rows('bookings')).toBe(1);
    expect(await rows('booking_slots')).toBe(1);
    expect(await rows('form_messages')).toBe(2);
  });

  it('shows the result with the warning about testimonials already on the page', async () => {
    const { cookie, id } = await seedVisitor();

    const html = await (
      await get(
        `${PAGE(id)}?feito=1&apagados=2&mantidos=1&depoimentos=1&assinantes=1&mais=1`,
        cookie,
      )
    ).text();

    expect(html).toContain('Rows deleted: 2.');
    expect(html).toContain('Subscribers kept because they are not canceled: 1.');
    expect(html).toContain('already copied into the page stays there');
    expect(html).toContain('Asaas keeps its own copy');
    expect(html).toContain('There are still rows for this search');
  });

  it('does nothing without the confirmation, without a pick or with a pick of another kind', async () => {
    const { cookie, id } = await seedVisitor();

    const unconfirmed = await erase(cookie, id, { email: VISITOR }, OWN);
    const wrong = await erase(cookie, id, { email: VISITOR, confirm: 'no' }, OWN);
    const nothing = await erase(cookie, id, { email: VISITOR, confirm: 'yes' }, []);
    const odd = await erase(cookie, id, { email: VISITOR, confirm: 'yes' }, ['other:1', 'broken']);

    for (const answer of [unconfirmed, wrong, nothing, odd]) {
      expect(where(answer)).toBe(`${PAGE(id)}?erro=request.invalid`);
    }
    expect(await rows('mailing_contacts')).toBe(2);
    await erase(cookie, id, { email: VISITOR, confirm: 'yes' }, OWN);
    const again = await erase(cookie, id, { email: VISITOR, confirm: 'yes' }, OWN);
    expect(where(again)).toContain('apagados=0');
    expect(await rows('mailing_contacts')).toBe(1);
  });

  it('leaves the rows of another person alone even when they are picked', async () => {
    const { cookie, id } = await seedVisitor();

    const response = await erase(cookie, id, { email: VISITOR, confirm: 'yes' }, [
      `mailing:${messageId(2)}`,
      `bookings:${messageId(2)}`,
    ]);

    expect(where(response)).toContain('apagados=0');
    expect(await rows('mailing_contacts')).toBe(2);
    expect(await rows('bookings')).toBe(2);
  });
});

describe('cost on the free database', () => {
  it('refuses a body over the size limit and keeps every repeated pick under it', async () => {
    const { cookie, id } = await seedVisitor();
    const tooMany = Array.from({ length: 2000 }, (_, index) => `mailing:${messageId(index)}`);

    const erased = await erase(cookie, id, { email: VISITOR, confirm: 'yes' }, tooMany);
    const exported = await post(EXPORT(id), { email: 'a'.repeat(40_000) }, { cookie });

    expect(where(erased)).toBe(`${PAGE(id)}?erro=request.invalid`);
    expect(where(exported)).toBe(`${PAGE(id)}?erro=request.invalid`);
    expect(await rows('mailing_contacts')).toBe(2);
    expect(where(await erase(cookie, id, { email: VISITOR, confirm: 'yes' }, OWN))).toContain(
      'feito=1',
    );
  });

  it('reads and writes a small number of rows to find and to delete one visitor', async () => {
    const { cookie, id } = await seedVisitor();

    const lookup = await metered(async () => {
      expect((await find(cookie, id, { email: VISITOR })).status).toBe(200);
    });
    const removal = await metered(async () => {
      expect((await erase(cookie, id, { email: VISITOR, confirm: 'yes' }, OWN)).status).toBe(302);
    });

    expect(lookup.read).toBeLessThanOrEqual(READ_BUDGET);
    expect(removal.written).toBeLessThanOrEqual(WRITE_BUDGET);
  });
});
