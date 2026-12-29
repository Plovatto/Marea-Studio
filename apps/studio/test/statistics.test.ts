import { disableApp, enableSiteWide, statisticsButtons } from '@marea/apps-kit';
import { LIMITS, withoutDeadAppSections } from '@marea/schema';
import { sha256Hex } from '@marea/worker-kit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBrake } from '../app/apps/statistics-brake.server.ts';
import { countStatistics } from '../app/apps/statistics.server.ts';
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
} from './visitor-kit.ts';
import { SITE_ID } from './shared-kit.ts';

const OTHER = '01890000-0000-7000-8000-000000000002';
const ORIGIN = `https://${addressOf(0)}`;
const OTHER_ORIGIN = `https://${addressOf(1)}`;
const NOW = Date.UTC(2026, 1, 1, 12);
const PATH = '/api/estatisticas/contar';
const BROWSER =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';
const HERO = 'hero000001.cta';

const pageJson = (enabled = true, stripped = false) => {
  const on = enableSiteWide(defaultSite('Loja', 'en'), 'statistics', { label: 'a', message: 'b' });
  const site = enabled ? on : disableApp(on, 'statistics');
  return JSON.stringify(stripped ? withoutDeadAppSections(site) : site);
};

let brake = createBrake();

const deps = (...args: Parameters<typeof visitorDeps>) => ({ ...visitorDeps(...args), brake });

const send = (
  payload: unknown = { kind: 'visit' },
  headers: Record<string, string> = {},
  origin = ORIGIN,
  siteId = SITE_ID,
) =>
  countStatistics(
    visitorRequest(PATH, origin, payload, { 'user-agent': BROWSER, ...headers }),
    deps(siteId, NOW),
  );

interface Row {
  site_id: string;
  day: string;
  kind: string;
  target: string;
  count: number;
}

const rows = async () =>
  (
    await test.DB.prepare(
      'select site_id, day, kind, target, count from site_stats_daily order by site_id, kind, target',
    ).all<Row>()
  ).results;

beforeEach(async () => {
  brake = createBrake();
  await resetTables();
  await seedHostedSites([SITE_ID, OTHER]);
  await publishPage(SITE_ID, pageJson());
  await publishPage(OTHER, pageJson());
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the pages the beacon is built for', () => {
  it('has the buttons the tests click', () => {
    expect(statisticsButtons(JSON.parse(pageJson())).map((button) => button.id)).toEqual(
      expect.arrayContaining(['nav', HERO, 'cta0000001.button']),
    );
  });
});

describe('counting a visit and a click', () => {
  it('counts a visit for the day of the server clock and answers 202 with one key and no cookie', async () => {
    const response = await send();

    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({ ok: true });
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(await rows()).toEqual([
      { site_id: SITE_ID, day: '2026-02-01', kind: 'visit', target: '', count: 1 },
    ]);
  });

  it('counts a click on a button that is on the published page', async () => {
    for (const button of ['nav', HERO, 'cta0000001.button']) {
      expect((await send({ kind: 'click', button })).status).toBe(202);
    }

    expect((await rows()).map((row) => row.target)).toEqual(['cta0000001.button', HERO, 'nav']);
  });

  it('adds one for every event it receives, because it keeps no visitor id to tell repeats apart', async () => {
    await send();
    await send();

    expect((await rows())[0]?.count).toBe(2);
  });

  it('works on the page made by the real publish step', async () => {
    await publishPage(SITE_ID, pageJson(true, true));

    expect((await send()).status).toBe(202);
    expect(await countRows('site_stats_daily')).toBe(1);
  });
});

describe('the statistics flag in the published copy metadata', () => {
  const headSpy = () => vi.spyOn(test.BUCKET, 'head');
  const getSpy = () => vi.spyOn(test.BUCKET, 'get');

  it('counts a visit with one head and no read of the page when the flag is on', async () => {
    await publishPage(SITE_ID, pageJson(), { statistics: '1' });
    const heads = headSpy();
    const reads = getSpy();

    const answers = [await send(), await send(), await send()];

    expect(answers.map((answer) => answer.status)).toEqual([202, 202, 202]);
    expect(heads).toHaveBeenCalledTimes(3);
    expect(reads).not.toHaveBeenCalled();
    expect((await rows())[0]?.count).toBe(3);
  });

  it('refuses without reading the page when the flag is off, whatever the body says', async () => {
    await publishPage(SITE_ID, pageJson(), { statistics: '0' });
    const reads = getSpy();

    await expectAnswer(await send(), 409, 'statistics.unavailable');
    await expectAnswer(await send({ kind: 'click', button: HERO }), 409, 'statistics.unavailable');

    expect(reads).not.toHaveBeenCalled();
    expect(await countRows('site_stats_daily')).toBe(0);
  });

  it('reads the page once for a click when the flag is on and checks the button list', async () => {
    await publishPage(SITE_ID, pageJson(), { statistics: '1' });
    const reads = getSpy();

    const known = await send({ kind: 'click', button: HERO });
    const unknown = await send({ kind: 'click', button: 'hero000001.button' });

    expect(known.status).toBe(202);
    await expectAnswer(unknown, 409, 'statistics.unavailable');
    expect(reads).toHaveBeenCalledTimes(2);
    expect((await rows()).map((row) => row.target)).toEqual([HERO]);
  });

  it('keeps the full read for a page published before the flag existed', async () => {
    const reads = getSpy();

    expect((await send()).status).toBe(202);
    expect(reads).toHaveBeenCalledTimes(1);

    await publishPage(SITE_ID, pageJson(false));
    await expectAnswer(await send(), 409, 'statistics.unavailable');
    expect(reads).toHaveBeenCalledTimes(2);
  });

  it('treats an unknown flag value as an old page', async () => {
    await publishPage(SITE_ID, pageJson(false), { statistics: 'maybe' });
    const reads = getSpy();

    await expectAnswer(await send(), 409, 'statistics.unavailable');
    expect(reads).toHaveBeenCalledTimes(1);
  });

  it('refuses a site with no published copy after one head', async () => {
    await test.BUCKET.delete(`sites/${SITE_ID}/published.json`);
    const reads = getSpy();

    await expectAnswer(await send(), 409, 'statistics.unavailable');
    expect(reads).not.toHaveBeenCalled();
  });
});

describe('what is not counted', () => {
  it.each([
    ['a button that is not on the page', { kind: 'click', button: 'hero000001.button' }],
    ['a button of a section that does not exist', { kind: 'click', button: 'zzzzzzzzzz.cta' }],
  ])('refuses %s and writes nothing', async (_name, payload) => {
    await expectAnswer(await send(payload), 409, 'statistics.unavailable');
    expect(await countRows('site_stats_daily')).toBe(0);
  });

  it('refuses while the app is off and counts again after a new publish with it on', async () => {
    await publishPage(SITE_ID, pageJson(false));
    const off = await send();
    await publishPage(SITE_ID, pageJson());

    expect([off.status, await errorOf(off)]).toEqual([409, 'statistics.unavailable']);
    expect((await send()).status).toBe(202);
    expect(await countRows('site_stats_daily')).toBe(1);
  });

  it('refuses a site that has no published copy', async () => {
    await test.BUCKET.delete(`sites/${SITE_ID}/published.json`);

    await expectAnswer(await send(), 409, 'statistics.unavailable');
    expect(await countRows('site_stats_daily')).toBe(0);
  });

  it.each([
    ['a search engine', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'],
    ['a headless browser', 'Mozilla/5.0 HeadlessChrome/120.0 Safari/537.36'],
    ['a command line tool', 'curl/8.4.0'],
    ['no user agent at all', ''],
  ])('answers 202 to %s and counts nothing, without reading the database', async (_name, agent) => {
    const queries: string[] = [];
    const response = await countStatistics(
      visitorRequest(PATH, ORIGIN, { kind: 'visit' }, { 'user-agent': agent }),
      deps(SITE_ID, NOW, {}, { DB: countingDb(queries) }),
    );

    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({ ok: true });
    expect(queries).toEqual([]);
    expect(await countRows('site_stats_daily')).toBe(0);
  });

  it.each([
    ['an unknown kind', { kind: 'scroll' }],
    ['a click with no button', { kind: 'click' }],
    ['an extra field such as a visitor id', { kind: 'visit', visitor: 'abc' }],
    ['text instead of an object', 'visit'],
    ['nothing', null],
  ])('refuses %s', async (_name, payload) => {
    await expectAnswer(await send(payload), 400, 'request.invalid');
    expect(await countRows('site_stats_daily')).toBe(0);
  });

  it('refuses a body above 256 bytes before reading it and a body that is not JSON', async () => {
    const big = await send({ kind: 'click', button: 'nav', pad: 'a'.repeat(300) });
    const text = await countStatistics(
      new Request('https://studio.test/api/estatisticas/contar', {
        method: 'POST',
        headers: { origin: ORIGIN, 'user-agent': BROWSER, 'content-type': 'text/plain' },
        body: 'visit',
      }),
      deps(SITE_ID, NOW),
    );

    await expectAnswer(big, 413, 'request.invalid');
    await expectAnswer(text, 400, 'request.invalid');
  });

  it.each([
    ['a page that is not a published address', 'https://evil.example'],
    ['the editor', 'https://studio.test'],
    ['a malformed origin', 'not a url'],
  ])('answers 403 to %s', async (_name, origin) => {
    await expectAnswer(await send({ kind: 'visit' }, {}, origin), 403, 'request.forbidden');
    expect(await countRows('site_stats_daily')).toBe(0);
  });

  it('answers the preflight of a published page and writes nothing', async () => {
    const response = await countStatistics(
      visitorRequest(PATH, ORIGIN, null, {}, 'OPTIONS'),
      deps(SITE_ID, NOW),
    );

    expect(response.status).toBe(204);
    expect(response.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(await countRows('site_stats_daily')).toBe(0);
  });
});

describe('each site counts for itself', () => {
  it('counts the page that asked, never another site', async () => {
    await send({ kind: 'visit' }, {}, OTHER_ORIGIN, OTHER);
    await send({ kind: 'visit' });
    await send({ kind: 'click', button: HERO }, {}, OTHER_ORIGIN, OTHER);

    expect((await rows()).map((row) => [row.site_id, row.kind, row.count])).toEqual([
      [SITE_ID, 'visit', 1],
      [OTHER, 'click', 1],
      [OTHER, 'visit', 1],
    ]);
  });

  it('keeps the limit of one site apart from the other', async () => {
    await test.DB.prepare(
      "insert into site_stats_daily (site_id, day, kind, target, count) values (?, '2026-02-01', 'visit', '', ?)",
    )
      .bind(SITE_ID, LIMITS.statisticsPerSitePerDay)
      .run();

    const over = await send();
    const other = await send({ kind: 'visit' }, {}, OTHER_ORIGIN, OTHER);

    expect([over.status, await errorOf(over), other.status]).toEqual([
      429,
      'request.rate_limited',
      202,
    ]);
    expect((await rows()).find((row) => row.site_id === SITE_ID)?.count).toBe(
      LIMITS.statisticsPerSitePerDay,
    );
  });

  it('answers 429 to a click once the limit of the product for the day is spent', async () => {
    await test.DB.prepare('insert into auth_limits (key, count, expires_at) values (?, ?, ?)')
      .bind('stats:all:2026-02-01', LIMITS.statisticsPerDay, NOW + 86_400_000)
      .run();

    await expectAnswer(await send({ kind: 'click', button: 'nav' }), 429, 'request.rate_limited');
    expect(await countRows('site_stats_daily')).toBe(0);
  });
});

describe('cost and privacy', () => {
  it('prepares two statements for a counted event and none for one that is refused before', async () => {
    const counted: string[] = [];
    const refused: string[] = [];

    await countStatistics(
      visitorRequest(PATH, ORIGIN, { kind: 'visit' }, { 'user-agent': BROWSER }),
      deps(SITE_ID, NOW, {}, { DB: countingDb(counted) }),
    );
    await countStatistics(
      visitorRequest(PATH, ORIGIN, { kind: 'click', button: 'nope' }, { 'user-agent': BROWSER }),
      deps(SITE_ID, NOW, {}, { DB: countingDb(refused) }),
    );

    expect(counted).toHaveLength(2);
    expect(refused).toEqual([]);
  });

  it('stores only the site, the day, the kind, the button and a count', async () => {
    await send({ kind: 'click', button: 'nav' }, { 'cf-connecting-ip': '198.51.100.77' });

    const columns = (
      await test.DB.prepare('pragma table_info(site_stats_daily)').all<{ name: string }>()
    ).results
      .map((column) => column.name)
      .sort((first, second) => first.localeCompare(second));
    const stored =
      JSON.stringify(await rows()) +
      JSON.stringify(await test.DB.prepare('select * from auth_limits').all());

    expect(columns).toEqual(['count', 'day', 'kind', 'site_id', 'target']);
    expect(stored).not.toContain('198.51.100.77');
    expect(stored).not.toContain(BROWSER);
  });

  it('answers 500 with a code and logs no body, address or agent when the database fails', async () => {
    const logs = consoleSpies();

    const response = await countStatistics(
      visitorRequest(
        PATH,
        ORIGIN,
        { kind: 'click', button: 'nav' },
        { 'user-agent': BROWSER, 'cf-connecting-ip': '198.51.100.77' },
      ),
      deps(SITE_ID, NOW, {}, { DB: failingDb('boom 198.51.100.77') }),
    );

    expect([response.status, await errorOf(response)]).toEqual([500, 'error.unexpected']);
    const text = printed(logs);
    expect(text).toContain(SITE_ID);
    expect(text).not.toContain('198.51.100.77');
    expect(text).not.toContain('nav');
    expect(text).not.toContain('Chrome');
  });
});

describe('the brakes kept in memory', () => {
  const visit = () => visitorRequest(PATH, ORIGIN, { kind: 'visit' }, { 'user-agent': BROWSER });

  it('lets one source send 30 events a minute to a site and then answers 429 before reading anything', async () => {
    for (let index = 0; index < 30; index += 1) expect((await send()).status).toBe(202);
    const reads = vi.spyOn(test.BUCKET, 'get');
    const queries: string[] = [];

    const over = await countStatistics(
      visit(),
      deps(SITE_ID, NOW, {}, { DB: countingDb(queries) }),
    );

    await expectAnswer(over, 429, 'request.rate_limited');
    expect(reads).not.toHaveBeenCalled();
    expect(queries).toEqual([]);
    expect((await rows())[0]?.count).toBe(30);
  });

  it('takes the addresses of one IPv6 network as one source', async () => {
    for (let index = 0; index < 30; index += 1) {
      const ip = `2001:db8:0:7::${String(index + 1)}`;
      expect((await send({ kind: 'visit' }, { 'cf-connecting-ip': ip })).status).toBe(202);
    }

    const over = await send({ kind: 'visit' }, { 'cf-connecting-ip': '2001:db8:0:7:1::' });
    const elsewhere = await send({ kind: 'visit' }, { 'cf-connecting-ip': '2001:db8:0:8::' });

    expect([over.status, elsewhere.status]).toEqual([429, 202]);
  });

  it('keeps one source apart from another source and from another site, and gives the tokens back with time', async () => {
    for (let index = 0; index < 31; index += 1) await send();

    const elsewhere = await send({ kind: 'visit' }, { 'cf-connecting-ip': '198.51.100.5' });
    const otherSite = await send({ kind: 'visit' }, {}, OTHER_ORIGIN, OTHER);
    const later = await countStatistics(visit(), {
      ...visitorDeps(SITE_ID, NOW + 60_000),
      brake,
    });

    expect([elsewhere.status, otherSite.status, later.status]).toEqual([202, 202, 202]);
  });

  it('remembers that the site closed for the day and answers before reading anything', async () => {
    await test.DB.prepare(
      "insert into site_stats_daily (site_id, day, kind, target, count) values (?, '2026-02-01', 'visit', '', ?)",
    )
      .bind(SITE_ID, LIMITS.statisticsPerSitePerDay)
      .run();

    const first = await send({ kind: 'visit' }, { 'cf-connecting-ip': '198.51.100.1' });
    const reads = vi.spyOn(test.BUCKET, 'get');
    const queries: string[] = [];
    const again = await countStatistics(
      visit(),
      deps(SITE_ID, NOW, {}, { DB: countingDb(queries) }),
    );
    const other = await send({ kind: 'visit' }, {}, OTHER_ORIGIN, OTHER);
    const tomorrow = await countStatistics(visit(), {
      ...visitorDeps(SITE_ID, NOW + 86_400_000),
      brake,
    });

    expect([first.status, again.status, other.status, tomorrow.status]).toEqual([
      429, 429, 202, 202,
    ]);
    expect(queries).toEqual([]);
    expect(reads).toHaveBeenCalledTimes(2);
  });

  it('remembers that the whole product closed for the day', async () => {
    await test.DB.prepare('insert into auth_limits (key, count, expires_at) values (?, ?, ?)')
      .bind('stats:all:2026-02-01', LIMITS.statisticsPerDay, NOW + 86_400_000)
      .run();

    const first = await send();
    const reads = vi.spyOn(test.BUCKET, 'get');
    const other = await send({ kind: 'visit' }, {}, OTHER_ORIGIN, OTHER);

    expect([first.status, other.status]).toEqual([429, 429]);
    expect(reads).not.toHaveBeenCalled();
  });

  it('keeps a bounded number of entries however many sources and sites write', () => {
    const small = createBrake();
    for (let index = 0; index < 5000; index += 1) {
      small.allow(SITE_ID, `198.51.100.${String(index)}`, NOW);
      small.allowAcrossSites(`198.51.100.${String(index)}`, NOW);
      small.close(`site-${String(index)}`, 'site', '2026-02-01');
    }

    expect(small.size()).toBeLessThanOrEqual(6000);
  });

  it('lets one source send 90 events a minute across all sites, then gives the tokens back with time', () => {
    const across = createBrake();
    const sites = ['site-a', 'site-b', 'site-c', 'site-d'];
    const sent = (source: string, now: number) =>
      Array.from({ length: 100 }, (_, index) => {
        const site = sites[index % sites.length] ?? 'site-a';
        return across.allow(site, source, now) && across.allowAcrossSites(source, now);
      }).filter(Boolean).length;

    expect(sent('198.51.100.1', NOW)).toBe(90);
    expect(sent('198.51.100.2', NOW)).toBe(90);
    expect(sent('198.51.100.1', NOW + 60_000)).toBe(90);
  });

  it('answers 429 to a source that spent its events across sites even where it is new', async () => {
    const ip = { 'cf-connecting-ip': '198.51.100.9' };
    for (let index = 0; index < 90; index += 1) brake.allowAcrossSites('198.51.100.9', NOW);

    const first = await send({ kind: 'visit' }, ip);
    const otherSite = await send({ kind: 'visit' }, ip, OTHER_ORIGIN, OTHER);
    const elsewhere = await send({ kind: 'visit' }, { 'cf-connecting-ip': '198.51.100.10' });

    expect([first.status, otherSite.status, elsewhere.status]).toEqual([429, 429, 202]);
  });
});

describe('one source against the shared daily counter', () => {
  const IP = '198.51.100.40';
  const day = '2026-02-01';
  const keyOf = async (ip: string) => `statistics:ip:${await sha256Hex(ip)}:${day}`;
  const spent = async (ip: string) =>
    (
      await test.DB.prepare('select count from auth_limits where key = ?')
        .bind(await keyOf(ip))
        .first<{ count: number }>()
    )?.count;
  const shared = async () =>
    (
      await test.DB.prepare('select count from auth_limits where key = ?')
        .bind(`stats:all:${day}`)
        .first<{ count: number }>()
    )?.count;
  const warm = (ip: string) => {
    for (let index = 0; index < LIMITS.statisticsPerIpFreePerDay; index += 1) {
      brake.pastFreeDay(ip, day);
    }
  };
  const sendFrom = (ip: string) => send({ kind: 'visit' }, { 'cf-connecting-ip': ip });

  it('caps one site at 1000 events a day and one source at 300 beyond its free 60', () => {
    expect(LIMITS.statisticsPerSitePerDay).toBe(1000);
    expect(LIMITS.statisticsPerIpFreePerDay).toBe(60);
    expect(LIMITS.statisticsPerIpPerDay).toBe(300);
  });

  it('writes nothing for a source that stays under the free events', async () => {
    expect((await sendFrom(IP)).status).toBe(202);

    expect(await spent(IP)).toBeUndefined();
    expect(await shared()).toBe(1);
  });

  it('counts a source in D1 once it passes the free events, and stops it at the daily cap before it spends the shared counter', async () => {
    warm(IP);
    await test.DB.prepare('insert into auth_limits (key, count, expires_at) values (?, ?, ?)')
      .bind(await keyOf(IP), LIMITS.statisticsPerIpPerDay - 1, NOW + 86_400_000)
      .run();

    const last = await sendFrom(IP);
    const over = await sendFrom(IP);

    expect([last.status, over.status]).toEqual([202, 429]);
    await expectAnswer(over, 429, 'request.rate_limited');
    expect(await shared()).toBe(1);
    expect((await rows())[0]?.count).toBe(1);
  });

  it('creates the row of a source from nothing at the first event past the free ones', async () => {
    warm(IP);

    expect((await sendFrom(IP)).status).toBe(202);

    expect(await spent(IP)).toBe(1);
  });

  it('writes nothing for a source when the statistics app is off on the published copy', async () => {
    warm(IP);
    await publishPage(SITE_ID, pageJson(false));

    const refused = await sendFrom(IP);

    expect(refused.status).toBe(409);
    expect(await spent(IP)).toBeUndefined();
    expect(await shared()).toBeUndefined();
  });

  it('stops a source spread over many /64 networks of one /48 at the cap of the /48', async () => {
    const ip = (index: number) => `2001:db8:5:${index.toString(16)}::1`;
    const network = await sha256Hex('2001:db8:5::/48');
    warm('2001:db8:5::/48');
    await test.DB.prepare('insert into auth_limits (key, count, expires_at) values (?, ?, ?)')
      .bind(`statistics:net:${network}:${day}`, LIMITS.statisticsPerNetworkPerDay, NOW + 86_400_000)
      .run();
    const first = await sendFrom(ip(1));
    const second = await sendFrom(ip(2));
    const elsewhere = await sendFrom('2001:db8:6::1');

    expect([first.status, second.status, elsewhere.status]).toEqual([429, 429, 202]);
  });

  it('remembers a refused source for the day and asks D1 nothing more for it', async () => {
    warm(IP);
    await test.DB.prepare('insert into auth_limits (key, count, expires_at) values (?, ?, ?)')
      .bind(await keyOf(IP), LIMITS.statisticsPerIpPerDay, NOW + 86_400_000)
      .run();
    const first = await sendFrom(IP);
    const queries: string[] = [];

    const again = await countStatistics(
      visitorRequest(
        PATH,
        ORIGIN,
        { kind: 'visit' },
        { 'user-agent': BROWSER, 'cf-connecting-ip': IP },
      ),
      deps(SITE_ID, NOW, {}, { DB: countingDb(queries) }),
    );

    expect([first.status, again.status]).toEqual([429, 429]);
    expect(queries).toEqual([]);
  });

  it('keeps another source, and the shared counter for it, open', async () => {
    warm(IP);
    await test.DB.prepare('insert into auth_limits (key, count, expires_at) values (?, ?, ?)')
      .bind(await keyOf(IP), LIMITS.statisticsPerIpPerDay, NOW + 86_400_000)
      .run();

    const blocked = await sendFrom(IP);
    const other = await sendFrom('198.51.100.41');

    expect([blocked.status, other.status]).toEqual([429, 202]);
  });

  it('gives the source its day back the next day', async () => {
    warm(IP);
    await test.DB.prepare('insert into auth_limits (key, count, expires_at) values (?, ?, ?)')
      .bind(await keyOf(IP), LIMITS.statisticsPerIpPerDay, NOW + 86_400_000)
      .run();

    const tomorrow = await countStatistics(
      visitorRequest(
        PATH,
        ORIGIN,
        { kind: 'visit' },
        { 'user-agent': BROWSER, 'cf-connecting-ip': IP },
      ),
      { ...visitorDeps(SITE_ID, NOW + 86_400_000), brake },
    );

    expect(tomorrow.status).toBe(202);
  });

  it('counts the free events per day and per source in the brake', () => {
    const own = createBrake();
    const results = Array.from({ length: LIMITS.statisticsPerIpFreePerDay + 1 }, () =>
      own.pastFreeDay(IP, day),
    );

    expect(results.filter(Boolean)).toHaveLength(1);
    expect(own.pastFreeDay('198.51.100.42', day)).toBe(false);
    expect(own.pastFreeDay(IP, '2026-02-02')).toBe(false);
  });
});
