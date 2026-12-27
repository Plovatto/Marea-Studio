import {
  addApprovedTestimonials,
  approvedTestimonialsAnswer,
  disableApp,
  statisticsButtons,
} from '@marea/apps-kit';
import { LIMITS, siteSchema, type Site } from '@marea/schema';
import { sha256Hex } from '@marea/worker-kit';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  allAppsSite,
  BOOKED_PHONE,
  GUEST_EMAIL,
  GUEST_PHONE,
  PRIVATE,
  publishedOf,
  saveAndPublish,
  visitorsOf,
} from './all-apps.ts';
import { withPlatformKey } from './ai-support.ts';
import { at, runCron } from './cron-kit.ts';
import { setupPanel, where } from './panel-kit.ts';
import { DB, get, outbox, outside, post, postBody, signInByCode, withApp } from './setup.ts';
import { countRows, errorOf, printed, consoleSpies } from './visitor-kit.ts';

withApp();

const NOW = Date.UTC(2026, 5, 10, 15);
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const PAGES = ['mensagens', 'lista', 'depoimentos', 'agenda', 'estatisticas'] as const;
const VISITOR_TABLES = [
  'form_messages',
  'mailing_contacts',
  'testimonial_submissions',
  'bookings',
] as const;

beforeEach(() => {
  at(NOW);
});

async function openSite(site: Site = allAppsSite()) {
  const panel = await setupPanel(null);
  const rev = await saveAndPublish(panel.id, panel.cookie, site, 1);
  return { ...panel, rev, visitors: await visitorsOf(panel.id, 'loja', NOW) };
}

const idIn = async (table: (typeof VISITOR_TABLES)[number]) =>
  (await DB.prepare(`select id from ${table}`).first<{ id: string }>())?.id ?? '';

const act = (cookie: string, siteId: string, page: string, fields: Record<string, string>) =>
  post(`/admin/${siteId}/${page}/acao`, fields, { cookie });

const totals = async () =>
  Object.fromEntries(
    await Promise.all(VISITOR_TABLES.map(async (table) => [table, await countRows(table)])),
  ) as Record<(typeof VISITOR_TABLES)[number], number>;

const ONE_OF_EACH = {
  form_messages: 1,
  mailing_contacts: 1,
  testimonial_submissions: 1,
  bookings: 1,
};

const answerWith = (intent: string, sent: string[]) => {
  outside.geminiAnswer = (body) => {
    sent.push(body);
    return {
      candidates: [
        { content: { parts: [{ functionCall: { name: 'choose_intent', args: { intent } } }] } },
      ],
    };
  };
};

async function visitOnce({ visitors }: Awaited<ReturnType<typeof openSite>>) {
  const answers = [
    await visitors.contact(),
    await visitors.newsletter(),
    await visitors.testimonial(),
    await visitors.book(),
    await visitors.open(),
    await visitors.click('nav'),
  ];
  return answers.map((answer) => answer.status);
}

describe('one site with every app on', () => {
  it('takes what visitors send through the real routes and shows each thing in its own screen', async () => {
    const opened = await openSite();
    const { cookie, id, visitors } = opened;
    const logs = consoleSpies();

    expect(await (await visitors.busy()).json()).toEqual({ busy: [] });
    expect(await visitOnce(opened)).toEqual([201, 201, 201, 201, 202, 202]);

    expect(await totals()).toEqual(ONE_OF_EACH);
    expect((await (await visitors.busy()).json<{ busy: number[] }>()).busy).toHaveLength(4);
    const again = await visitors.book();
    expect([again.status, await errorOf(again)]).toEqual([409, 'booking.taken']);

    const [messages, list, testimonials, agenda, statistics] = await Promise.all(
      PAGES.map(async (page) => (await get(`/admin/${id}/${page}`, cookie)).text()),
    );
    expect(messages).toContain(PRIVATE);
    expect(list).toContain(GUEST_EMAIL);
    expect(testimonials).toContain('They answered the same day.');
    expect(agenda).toContain(BOOKED_PHONE);
    expect(statistics).not.toContain(PRIVATE);
    expect(statistics).not.toContain(GUEST_EMAIL);
    expect(printed(logs)).not.toMatch(/Private|private\.guest|91234/u);
  });

  it('opens each screen only to the roles that may see it', async () => {
    const opened = await openSite();
    await visitOnce(opened);
    const { cookie, id, team, finance } = opened;
    const stranger = await signInByCode('zed@example.com');
    const statusesOf = (who: string) =>
      Promise.all(PAGES.map(async (page) => (await get(`/admin/${id}/${page}`, who)).status));

    expect(await statusesOf(cookie)).toEqual([200, 200, 200, 200, 200]);
    expect(await statusesOf(team)).toEqual([200, 200, 200, 200, 200]);
    expect(await statusesOf(finance)).toEqual([404, 404, 404, 404, 200]);
    expect(await statusesOf(stranger)).toEqual([404, 404, 404, 404, 404]);
  });

  it('carries the answers of the owner on: message read, booking confirmed, testimonial on the page', async () => {
    const opened = await openSite();
    await visitOnce(opened);
    const { cookie, id, rev, team } = opened;

    const done = [
      await act(cookie, id, 'mensagens', {
        action: 'mark',
        messageId: await idIn('form_messages'),
        status: 'read',
      }),
      await act(team, id, 'agenda', { action: 'approve', bookingId: await idIn('bookings') }),
      await act(cookie, id, 'depoimentos', {
        action: 'approve',
        testimonialId: await idIn('testimonial_submissions'),
      }),
    ];
    for (const response of done) expect(where(response)).toContain('feito=1');

    const csv = await get(`/admin/${id}/lista/baixar`, cookie);
    expect(await csv.text()).toContain(GUEST_EMAIL);

    const answer = approvedTestimonialsAnswer.parse(
      await (await get(`/editar/${id}/depoimentos`, cookie)).json(),
    );
    expect(answer.testimonials).toHaveLength(1);
    const site = allAppsSite();
    const section = site.apps.testimonial_requests?.config.sectionId ?? '';
    const shown = addApprovedTestimonials(site, section, answer.testimonials, 'Anonymous');
    at(NOW + HOUR);
    await saveAndPublish(id, cookie, shown, rev);

    const page = JSON.stringify(await publishedOf(id));
    expect(page).toContain('They answered the same day.');
    for (const secret of [GUEST_EMAIL, GUEST_PHONE]) expect(page).not.toContain(secret);
  });

  it('answers the assistant from the same rows and never sends a visitor to the model', async () => {
    const opened = await openSite();
    await visitOnce(opened);
    const { cookie, id } = opened;
    const path = `/admin/${id}/assistente`;
    const send = (body: object) => postBody(path, cookie, JSON.stringify(body));
    await send({ kind: 'accept' });

    await withPlatformKey(async () => {
      const sent: string[] = [];
      answerWith('messages_new', sent);
      const first = await send({ kind: 'ask', requestId: 'panel-review-0001', message: 'News?' });
      expect(await first.json()).toEqual({ intent: 'messages_new', available: true, value: 1 });

      answerWith('mailing_total', sent);
      const second = await send({ kind: 'ask', requestId: 'panel-review-0002', message: 'List?' });
      expect(await second.json()).toEqual({ intent: 'mailing_total', available: true, value: 1 });

      expect(sent).toHaveLength(2);
      for (const secret of [PRIVATE, GUEST_EMAIL, GUEST_PHONE]) {
        expect(sent.join('')).not.toContain(secret);
      }
    });
  });

  it('sends one notice without the message, then lets go of old rows and keeps what people gave for good', async () => {
    const opened = await openSite();
    await visitOnce(opened);
    outbox.length = 0;

    await runCron(NOW + HOUR);
    await runCron(NOW + 2 * HOUR);

    expect(outbox).toHaveLength(1);
    expect(outbox[0]?.to).toBe('ana@example.com');
    expect(outbox[0]?.text).toContain(`/admin/${opened.id}/mensagens`);
    expect(JSON.stringify(outbox)).not.toMatch(/Private|private\.guest|91234/u);

    await runCron(NOW + 3 * DAY);
    expect(await DB.prepare('select status from bookings').first()).toEqual({ status: 'expired' });
    expect(await countRows('booking_slots')).toBe(0);
    expect(await totals()).toEqual(ONE_OF_EACH);

    await runCron(NOW + 200 * DAY);
    expect(await totals()).toEqual({ ...ONE_OF_EACH, form_messages: 0, bookings: 0 });
    expect(await countRows('site_stats_daily')).toBe(0);
    expect(outbox).toHaveLength(1);
  });

  it('refuses visitors once the apps are off, and keeps the screens that still hold data', async () => {
    const opened = await openSite();
    await visitOnce(opened);
    const { cookie, id, rev, visitors } = opened;
    const apps = Object.keys(allAppsSite().apps) as (keyof Site['apps'])[];
    const off = siteSchema.parse(
      apps.reduce<Site>((site, app) => disableApp(site, app), allAppsSite()),
    );
    expect(statisticsButtons(off).length).toBeGreaterThan(0);
    at(NOW + HOUR);
    await saveAndPublish(id, cookie, off, rev);

    const answers = [
      await visitors.contact(),
      await visitors.newsletter(),
      await visitors.testimonial(),
      await visitors.book(visitors.starts[4]),
      await visitors.busy(),
      await visitors.open(),
    ];

    expect(await Promise.all(answers.map(errorOf))).toEqual([
      'contact.unavailable',
      'newsletter.unavailable',
      'testimonial.unavailable',
      'booking.unavailable',
      'booking.unavailable',
      'statistics.unavailable',
    ]);
    expect(await totals()).toEqual(ONE_OF_EACH);
    const screens = PAGES.map(async (page) => (await get(`/admin/${id}/${page}`, cookie)).status);
    expect(await Promise.all(screens)).toEqual([200, 200, 200, 200, 200]);
  });
});

describe('the daily brake of the visitor forms in the whole product', () => {
  const CLOSED = 'Visitor forms are paused for today';

  it('refuses the four forms, keeps statistics and the busy times open, and tells the owner in the panel', async () => {
    const { cookie, id, visitors } = await openSite();
    expect(await (await get(`/admin/${id}`, cookie)).text()).not.toContain(CLOSED);
    await DB.prepare('insert into auth_limits (key, count, expires_at) values (?, ?, ?)')
      .bind('forms:product:2026-06-10', LIMITS.formsPerProductPerDay, NOW + DAY)
      .run();

    const forms = [
      await visitors.contact(),
      await visitors.newsletter(),
      await visitors.testimonial(),
      await visitors.book(),
    ];
    const open = [await visitors.busy(), await visitors.open('198.51.100.77')];

    expect(forms.map((response) => response.status)).toEqual([429, 429, 429, 429]);
    expect(await Promise.all(forms.map(errorOf))).toEqual(Array(4).fill('request.rate_limited'));
    expect(open.map((response) => response.status)).toEqual([200, 202]);
    expect(await totals()).toEqual({
      form_messages: 0,
      mailing_contacts: 0,
      testimonial_submissions: 0,
      bookings: 0,
    });
    expect(await (await get(`/admin/${id}`, cookie)).text()).toContain(CLOSED);
  });

  it('stops one source at its daily forms cap across all four forms before it spends the site or the product counter', async () => {
    const { visitors } = await openSite();
    const source = await sha256Hex('198.51.100.88');
    await DB.prepare('insert into auth_limits (key, count, expires_at) values (?, ?, ?)')
      .bind(`forms:ip:${source}:2026-06-10`, LIMITS.formsPerIpPerDay, NOW + DAY)
      .run();

    const answers = [
      await visitors.contact('198.51.100.88'),
      await visitors.newsletter(GUEST_EMAIL, '198.51.100.88'),
      await visitors.testimonial('198.51.100.88'),
      await visitors.book(undefined, '198.51.100.88'),
    ];

    expect(answers.map((response) => response.status)).toEqual([429, 429, 429, 429]);
    expect(await totals()).toEqual({
      form_messages: 0,
      mailing_contacts: 0,
      testimonial_submissions: 0,
      bookings: 0,
    });
    const product = await DB.prepare('select count from auth_limits where key = ?')
      .bind('forms:product:2026-06-10')
      .first();
    expect(product).toBeNull();
    const perSite = await DB.prepare('select count(*) as total from auth_limits where key like ?')
      .bind('%:site:%')
      .first<{ total: number }>();
    expect(perSite?.total).toBe(0);
  });

  it('stops one /48 network at its daily forms cap however many /64 networks it uses', async () => {
    const { visitors } = await openSite();
    const network = await sha256Hex('2001:db8:9::/48');
    await DB.prepare('insert into auth_limits (key, count, expires_at) values (?, ?, ?)')
      .bind(`forms:net:${network}:2026-06-10`, LIMITS.formsPerNetworkPerDay, NOW + DAY)
      .run();

    const first = await visitors.contact('2001:db8:9:1::1');
    const second = await visitors.contact('2001:db8:9:2::1');
    const elsewhere = await visitors.contact('2001:db8:a::1');

    expect([first.status, second.status, elsewhere.status]).toEqual([429, 429, 201]);
  });

  it('counts one send of each of the four forms against the day of the product', async () => {
    const { visitors } = await openSite();

    await visitors.contact();
    await visitors.newsletter();
    await visitors.testimonial();
    await visitors.book();

    const spent = await DB.prepare('select count from auth_limits where key = ?')
      .bind('forms:product:2026-06-10')
      .first<{ count: number }>();
    expect(spent?.count).toBe(4);
  });
});
