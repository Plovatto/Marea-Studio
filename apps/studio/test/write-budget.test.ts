import { findPanelPeople, listPersonNames, openSiteScope, utcDay } from '@marea/db';
import { LIMITS } from '@marea/schema';
import { beforeEach, describe, expect, it } from 'vitest';
import { FORM_LIMITS } from '../app/apps/public-visitor.server.ts';
import { AUTH_PURGE_HOUR_UTC } from '../app/apps/auth-retention.server.ts';
import { PURGE_BATCH, PURGE_BATCHES_PER_RUN } from '../app/apps/purge-batches.server.ts';
import { sharedBrake } from '../app/apps/statistics-brake.server.ts';
import { networkOf } from '../app/apps/visitor-source.server.ts';
import { allAppsSite, saveAndPublish, visitorsOf } from './all-apps.ts';
import { cloudflare } from './cloudflare-fake.ts';
import {
  numbers,
  ownerOf,
  seedInvitations,
  seedSessions,
  seedVerifications,
  withOrganization,
} from './auth-retention-kit.ts';
import { at, runCron } from './cron-kit.ts';
import { metered } from './d1-meter.ts';
import { KEY, paid, subscribeAs, webhook } from './plans-kit.ts';
import { siteJson } from './plans-site.ts';
import { askCode, createOwnedSite, DB, get, lastCode, post, withApp, withCode } from './setup.ts';
import { publishPage } from './visitor-kit.ts';

withApp();

const NOW = Date.UTC(2026, 5, 10, 15);
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const BUTTONS = 60;
const QUARTER = 15 * 60 * 1000;
const LIVE_BOOKINGS = LIMITS.bookingPerSitePerDay * LIMITS.bookingWindowDays;
const DAILY_WRITES = 100_000;
const OWNER_RESERVE = 20_000;
const EXPIRED_ROWS_MARGIN = 5_000;
const DAILY_READS = 5_000_000;
const FORMS = FORM_LIMITS.perSitePerDay;
const SOURCED_IP = '198.51.100.60';
const V6_USED = '2001:db8:7:1::1';
const V6_NEW = '2001:db8:7:2::1';

const PURGED_BOOKING_ROWS = 6;

const ROWS_WRITTEN = {
  contactFirst: 16,
  contact: 8,
  newsletterFirst: 12,
  newsletter: 8,
  testimonialFirst: 12,
  testimonial: 8,
  bookingFirst: 39,
  booking: 31,
  bookingTaken: 5,
  busy: 0,
  visitFirst: 5,
  visit: 2,
  visitSourced: 5,
  visitSourcedV6: 6,
  contactV6: 13,
  markRead: 1,
  confirmBooking: 2,
  approve: 2,
  subscribe: 14,
  payment: 6,
  saveAndPublish: 6,
  signIn: 56,
  idleCron: 0,
  noticeCron: 6,
  purgeCron: 28,
  authPurgeCron: 902,
};

const ROWS_READ = {
  contact: 510,
  newsletter: 2012,
  testimonial: 1212,
  booking: 29,
  bookingOver: 35,
  busy: 48,
  visit: 130,
  panelHome: 681,
  cron: 1231,
  authPurgeCron: 9244,
};

const AUTH_ROWS_KEPT = 2000;

const SEARCHED_SUBSCRIBERS = 2000;

const ROWS_READ_SEARCH = {
  nobody: SEARCHED_SUBSCRIBERS,
  firstCandidates: 50,
  recentNames: 4 * (SEARCHED_SUBSCRIBERS / 2),
};

type Cost = Awaited<ReturnType<typeof metered>>;

const overBudget = <Name extends string>(
  costs: Readonly<Record<Name, Cost>>,
  limits: Readonly<Record<Name, number>>,
  kind: keyof Cost,
) =>
  (Object.keys(limits) as Name[])
    .filter((name) => costs[name][kind] > limits[name])
    .map((name) => [name, costs[name][kind]]);

beforeEach(() => {
  at(NOW);
});

async function openSite() {
  const owner = await createOwnedSite();
  const rev = await saveAndPublish(owner.id, owner.cookie, allAppsSite(120), 1);
  return { ...owner, rev, visitors: await visitorsOf(owner.id, 'loja', NOW) };
}

type Opened = Awaited<ReturnType<typeof openSite>>;

const succeeds = (send: () => Promise<Response>) =>
  metered(async () => {
    const sent = await send();
    if (!sent.ok) throw new Error(`${String(sent.status)} ${await sent.text()}`);
  });

const idIn = async (table: string) =>
  (await DB.prepare(`select id from ${table} order by id`).first<{ id: string }>())?.id ?? '';

async function costOfVisitors({ visitors }: Opened) {
  return {
    contactFirst: await succeeds(() => visitors.contact()),
    contact: await succeeds(() => visitors.contact()),
    newsletterFirst: await succeeds(() => visitors.newsletter()),
    newsletter: await succeeds(() => visitors.newsletter('second@example.test')),
    testimonialFirst: await succeeds(() => visitors.testimonial()),
    testimonial: await succeeds(() => visitors.testimonial()),
    bookingFirst: await succeeds(() => visitors.book()),
    booking: await succeeds(() => visitors.book(visitors.starts[4])),
    bookingTaken: await metered(() => visitors.book()),
    busy: await succeeds(() => visitors.busy()),
    visitFirst: await succeeds(() => visitors.open()),
    visit: await succeeds(() => visitors.open()),
    visitSourced: await succeeds(() => {
      for (let count = 0; count < LIMITS.statisticsPerIpFreePerDay; count += 1) {
        sharedBrake.pastFreeDay(SOURCED_IP, utcDay(NOW));
      }
      return visitors.open(SOURCED_IP);
    }),
    visitSourcedV6: await succeeds(() => {
      for (let count = 0; count < LIMITS.statisticsPerIpFreePerDay; count += 1) {
        sharedBrake.pastFreeDay(networkOf(V6_USED), utcDay(NOW));
      }
      return visitors.open(V6_USED);
    }).then(async () => succeeds(() => visitors.open(V6_NEW))),
    contactV6: await succeeds(() => visitors.contact(V6_USED)).then(() =>
      succeeds(() => visitors.contact(V6_NEW)),
    ),
  };
}

async function costOfPanel({ id, cookie }: Opened) {
  const act = (page: string, fields: Record<string, string>) =>
    metered(async () => {
      const response = await post(`/admin/${id}/${page}/acao`, fields, { cookie });
      expect(response.headers.get('location')).toContain('feito=1');
    });
  const messageId = await idIn('form_messages');
  const bookingId = await idIn('bookings');
  const testimonialId = await idIn('testimonial_submissions');
  await get(`/admin/${id}`, cookie);
  return {
    markRead: await act('mensagens', { action: 'mark', messageId, status: 'read' }),
    confirmBooking: await act('agenda', { action: 'approve', bookingId }),
    approve: await act('depoimentos', { action: 'approve', testimonialId }),
  };
}

async function costOfPlans({ id, cookie }: Opened) {
  await post(`/editar/${id}/asaas`, { apiKey: KEY, environment: 'sandbox' }, { cookie });
  await publishPage(id, siteJson());
  return {
    subscribe: await succeeds(() => subscribeAs('ana@example.test', '203.0.113.9')),
    payment: await succeeds(() => webhook(id, paid('pay_1'))),
  };
}

async function costOfOwner({ id, cookie, rev }: Opened) {
  const publishing = await metered(() => saveAndPublish(id, cookie, allAppsSite(60), rev));
  const signIn = await metered(async () => {
    await askCode('second@example.com', '198.51.100.9');
    await withCode(lastCode(), 'second@example.com');
  });
  return { saveAndPublish: publishing, signIn };
}

const AUTH_PURGE_TIME = Date.UTC(2027, 0, 1, AUTH_PURGE_HOUR_UTC);
const AUTH_BACKLOG = PURGE_BATCH * PURGE_BATCHES_PER_RUN;

async function seedAuthBacklog({ id }: Opened) {
  const userId = await ownerOf();
  await withOrganization(id);
  await seedSessions(userId, AUTH_BACKLOG, AUTH_PURGE_TIME - 1);
  await seedVerifications(AUTH_BACKLOG, AUTH_PURGE_TIME - 1);
  await seedInvitations(id, userId, AUTH_BACKLOG, 0);
}

describe('rows written to the database', () => {
  it('stay under the known cost of each action, and one site at every cap takes a small part of the day', async () => {
    const opened = await openSite();
    const visitors = await costOfVisitors(opened);
    const noticeCron = await metered(() => runCron(NOW + 1000));
    const panel = await costOfPanel(opened);
    const plans = await costOfPlans(opened);
    at(NOW + HOUR);
    const owner = await costOfOwner(opened);
    const purgeCron = await metered(() => runCron(NOW + 200 * DAY));
    const idleCron = await metered(() => runCron(NOW + 200 * DAY + HOUR));
    await seedAuthBacklog(opened);
    const authPurgeCron = await metered(() => runCron(AUTH_PURGE_TIME));
    const costs = {
      ...visitors,
      ...panel,
      ...plans,
      ...owner,
      noticeCron,
      purgeCron,
      idleCron,
      authPurgeCron,
    };

    expect(overBudget(costs, ROWS_WRITTEN, 'written')).toEqual([]);

    const rows = ROWS_WRITTEN;
    const siteDay =
      FORMS * (rows.contact + rows.newsletter + rows.testimonial) +
      FORMS * (rows.subscribe + rows.payment) +
      FORMS * (2 * rows.markRead + rows.approve) +
      LIMITS.bookingPerSitePerDay * (rows.booking + rows.confirmBooking) +
      (FORMS - LIMITS.bookingPerSitePerDay) * rows.bookingTaken +
      LIMITS.statisticsPerSitePerDay * rows.visitSourcedV6;
    expect(siteDay).toBeLessThan(DAILY_WRITES / 5);
    const newSourceRows = rows.contactV6 - rows.contact;
    const dearestForm =
      Math.max(
        rows.contact,
        rows.newsletter,
        rows.testimonial,
        rows.booking + rows.confirmBooking,
      ) + newSourceRows;
    const ownerDay =
      20 * rows.signIn + 10 * rows.saveAndPublish + 24 * rows.noticeCron + rows.authPurgeCron;
    const visitorDay =
      LIMITS.formsPerProductPerDay * dearestForm + LIMITS.statisticsPerDay * rows.visitSourcedV6;
    expect(ownerDay).toBeLessThanOrEqual(OWNER_RESERVE);
    expect(visitorDay + OWNER_RESERVE + EXPIRED_ROWS_MARGIN).toBeLessThan(DAILY_WRITES);
    expect(24 * rows.idleCron).toBeLessThan(DAILY_WRITES / 100);
  });
});

const PURGED_BOOKINGS = 20;

describe('rows written to purge old bookings', () => {
  it('stay under the known cost of one purged booking with its cells and index entries', async () => {
    const { id } = await createOwnedSite();
    const time = String(NOW - HOUR);
    const first = String(NOW - 300 * DAY);
    await DB.batch(
      [
        `${numbers(PURGED_BOOKINGS)} insert into bookings
          (id, site_id, request_id, service_id, service_name, minutes, start_at, status, name, phone,
            email, created_at, updated_at)
          select ${ROW_ID}, ?, ${REQUEST}, 'service001a', 'Consulta', 60,
            ${first} + i * ${String(HOUR)}, 'confirmed', 'Ana', '+55' || i, 'p' || i || '@example.test',
            ${time}, ${time} from n`,
        `${numbers(PURGED_BOOKINGS)} insert into booking_slots (site_id, time, booking_id)
          select ?, ${first} + i * ${String(HOUR)} + k * ${String(QUARTER)}, ${ROW_ID}
          from n, (select 0 as k union select 1 union select 2 union select 3)`,
      ].map((fill) => DB.prepare(fill).bind(id)),
    );

    const purge = await metered(() => runCron(NOW + 200 * DAY));

    expect(await DB.prepare('select count(*) as left from bookings').first('left')).toBe(0);
    expect(purge.written).toBeLessThanOrEqual(PURGED_BOOKING_ROWS * PURGED_BOOKINGS);
  });
});

const ROW_ID = "printf('01890000-0000-7000-8000-%012d', i)";

const REQUEST = "printf('seeded-%010d', i)";

async function fillToTheCaps(siteId: string) {
  const time = String(NOW - HOUR);
  const fills = [
    `${numbers(LIMITS.contactInbox - 1)} insert into form_messages
      (id, site_id, request_id, status, answers, size, created_at, updated_at)
      select ${ROW_ID}, ?, ${REQUEST}, 'new', '{}', 2, ${time}, ${time} from n`,
    `${numbers(LIMITS.newsletterContacts - 1)} insert into mailing_contacts
      (id, site_id, request_id, email, consent_text, consent_version, consented_at)
      select ${ROW_ID}, ?, ${REQUEST}, 'p' || i || '@example.test', 'Yes', '0123456789abcdef', ${time} from n`,
    `${numbers(LIMITS.testimonialStored - 1)} insert into testimonial_submissions
      (id, site_id, request_id, status, author, role, text, show_name, lang, consent_version,
        consent_text, created_at, updated_at)
      select ${ROW_ID}, ?, ${REQUEST},
        case when i < ${String(LIMITS.testimonialPending)} then 'pending' else 'approved' end,
        'Ana', '', 'Good', 1, 'en', '0123456789abcdef', 'Yes', ${time}, ${time} from n`,
    `${numbers(LIVE_BOOKINGS)} insert into bookings
      (id, site_id, request_id, service_id, service_name, minutes, start_at, status, name, phone,
        email, created_at, updated_at)
      select ${ROW_ID}, ?, ${REQUEST}, 'service001a', 'Consulta', 60,
        ${String(NOW + 3 * HOUR)} + i * ${String(QUARTER)}, 'confirmed', 'Ana', '+55' || i, '',
        ${time}, ${time} from n`,
    `${numbers(BUTTONS)} insert into site_stats_daily (site_id, day, kind, target, count)
      select ?, '2026-06-10', 'click', 'b' || i, 1 from n`,
  ];
  await DB.batch(fills.map((fill) => DB.prepare(fill).bind(siteId)));
}

async function bookThreeMore(visitors: Opened['visitors']) {
  const apart = visitors.starts.reduce<number[]>(
    (kept, start) => (start - (kept.at(-1) ?? 0) >= 2 * HOUR ? [...kept, start] : kept),
    [],
  );
  const [, second = 0, third = 0, fourth = 0] = apart;
  await succeeds(() => visitors.book(second));
  await succeeds(() => visitors.book(third));
  return metered(async () => {
    expect((await visitors.book(fourth)).status).toBe(429);
  });
}

async function meteredAuthScan(siteId: string) {
  const userId = await ownerOf();
  await withOrganization(siteId);
  await seedSessions(userId, AUTH_ROWS_KEPT, AUTH_PURGE_TIME + DAY);
  await seedVerifications(AUTH_ROWS_KEPT, AUTH_PURGE_TIME + DAY);
  await seedInvitations(siteId, userId, AUTH_ROWS_KEPT, AUTH_PURGE_TIME + DAY);
  return metered(() => runCron(AUTH_PURGE_TIME));
}

describe('rows read from the database', () => {
  it('stay under the known cost of each action on a site with full lists', async () => {
    const { id, cookie, visitors } = await openSite();
    await fillToTheCaps(id);
    const costs = {
      contact: await succeeds(() => visitors.contact()),
      newsletter: await succeeds(() => visitors.newsletter()),
      testimonial: await succeeds(() => visitors.testimonial()),
      booking: await succeeds(() => visitors.book()),
      bookingOver: await bookThreeMore(visitors),
      busy: await succeeds(() => visitors.busy()),
      visit: await succeeds(() => visitors.open()),
      panelHome: await succeeds(() => get(`/admin/${id}`, cookie)),
      cron: await metered(() => runCron(NOW + HOUR)),
      authPurgeCron: await meteredAuthScan(id),
    };

    expect(overBudget(costs, ROWS_READ, 'read')).toEqual([]);
    expect(costs.authPurgeCron.read).toBeLessThan(DAILY_READS / 100);

    const rows = ROWS_READ;
    const siteDay =
      FORMS * (rows.contact + rows.newsletter + rows.testimonial + rows.booking) +
      LIMITS.statisticsPerSitePerDay * rows.visit;
    expect(siteDay).toBeLessThan((DAILY_READS * 3) / 10);
    expect(LIMITS.statisticsPerDay * rows.visit).toBeLessThan((DAILY_READS * 3) / 10);
    const dearestList = Math.max(rows.contact, rows.newsletter, rows.testimonial);
    expect(
      LIMITS.formsPerProductPerDay * dearestList + LIMITS.statisticsPerDay * rows.visit,
    ).toBeLessThan(DAILY_READS);
    const bookingDay = FORMS * rows.bookingOver;
    expect(Math.floor(DAILY_READS / bookingDay)).toBeGreaterThanOrEqual(8);
  });
});

describe('rows read by the assistant search', () => {
  it('reads about one index entry per subscriber of the site and stops at the candidates', async () => {
    const { id } = await createOwnedSite();
    await DB.prepare(
      `${numbers(SEARCHED_SUBSCRIBERS)} insert into subscribers
        (id, site_id, plan_id, cycle, amount_minor, currency, name, email, status, status_at,
          asaas_customer_id, asaas_subscription_id, created_at, updated_at)
        select ${ROW_ID}, ?, 'basic00001', 'month', 4990, 'BRL', 'Person ' || i,
          'p' || i || '@example.test', 'active', 0, 'cus_1', 'sub_p' || i, 1, 1 from n`,
    )
      .bind(id)
      .run();
    const scope = openSiteScope({ d1: DB, now: () => NOW });
    const search = (word: string) => metered(() => findPanelPeople(scope, id, [word], 50));
    const costs = {
      nobody: await search('zed'),
      firstCandidates: await search('person'),
      recentNames: await metered(() => listPersonNames(scope, id, 1000)),
    };

    expect(overBudget(costs, ROWS_READ_SEARCH, 'read')).toEqual([]);
  });
});

const DOMAIN_SWEEP = { rows: 20, read: 300, written: 62 };

describe('the hourly domain sweep', () => {
  it('stays under the known cost for the most domains it claims in one run', async () => {
    const { id } = await createOwnedSite();
    for (let index = 0; index < DOMAIN_SWEEP.rows; index += 1) {
      const name = `d${String(index)}.example.com`;
      cloudflare.hostnames.set(`cf-${String(index)}`, {
        id: `cf-${String(index)}`,
        hostname: name,
        status: 'pending',
        ssl: { status: 'pending_validation' },
      });
      await DB.prepare(
        `insert into domains (id, site_id, hostname, state, provider_id, challenge, verified_at, created_at, updated_at)
         values (?, ?, ?, 'pending', ?, ?, ?, ?, ?)`,
      )
        .bind(
          `domain-${String(index)}`,
          id,
          name,
          `cf-${String(index)}`,
          `marea-${String(index).padStart(32, '0')}`,
          NOW,
          NOW,
          NOW,
        )
        .run();
    }

    const cost = await metered(() => runCron(NOW + DAY));

    expect(cost.read).toBeLessThanOrEqual(DOMAIN_SWEEP.read);
    expect(cost.written).toBeLessThanOrEqual(DOMAIN_SWEEP.written);
    expect(cloudflare.calls.filter((call) => call.method === 'GET')).toHaveLength(
      DOMAIN_SWEEP.rows,
    );
  });
});
