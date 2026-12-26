import { LIMITS, type StatisticsRequest } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import {
  closedLimit,
  countSiteEvent,
  DbError,
  hasSiteStats,
  openSiteScope,
  purgeSiteStats,
  readSiteStats,
  readSiteTotals,
} from '../src/index.ts';
import {
  ana,
  bia,
  clock,
  countingDatabase,
  create,
  DAY,
  DB,
  exec,
  planDetails,
  scope,
  START,
  useDatabase,
} from './setup.ts';

useDatabase();

const VISIT: StatisticsRequest = { kind: 'visit' };
const NAV: StatisticsRequest = { kind: 'click', button: 'nav' };
const HERO: StatisticsRequest = { kind: 'click', button: 'abcdefghij1.cta' };
const MISSING = '01890000-0000-7000-8000-00000000dead';
const TODAY = '2026-01-01';

interface Row {
  day: string;
  kind: string;
  target: string;
  count: number;
}

const rows = async () =>
  (
    await DB.prepare(
      'select day, kind, target, count from site_stats_daily order by day, kind, target',
    ).all<Row>()
  ).results;

const globalCount = async (day = TODAY) =>
  (
    await DB.prepare('select count from auth_limits where key = ?')
      .bind(`stats:all:${day}`)
      .first<{ count: number }>()
  )?.count;

const seed = (siteId: string, day: string, kind: string, target: string, count: number) =>
  exec(
    'insert into site_stats_daily (site_id, day, kind, target, count) values (?, ?, ?, ?, ?)',
    siteId,
    day,
    kind,
    target,
    count,
  );

describe('counting an event', () => {
  it('keeps one counter row per site, day, kind and target and adds one each time', async () => {
    const { id } = await create(ana(), 'ana-site');

    const outcomes = [
      await countSiteEvent(scope(), id, VISIT),
      await countSiteEvent(scope(), id, VISIT),
      await countSiteEvent(scope(), id, NAV),
      await countSiteEvent(scope(), id, HERO),
      await countSiteEvent(scope(), id, HERO),
    ];

    expect(outcomes).toEqual(['counted', 'counted', 'counted', 'counted', 'counted']);
    expect(await rows()).toEqual([
      { day: TODAY, kind: 'click', target: 'abcdefghij1.cta', count: 2 },
      { day: TODAY, kind: 'click', target: 'nav', count: 1 },
      { day: TODAY, kind: 'visit', target: '', count: 2 },
    ]);
    expect(await globalCount()).toBe(5);
  });

  it('starts a new day at midnight UTC and not before', async () => {
    const { id } = await create(ana(), 'ana-site');

    clock.now = START + DAY - 1;
    await countSiteEvent(scope(), id, VISIT);
    clock.now = START + DAY;
    await countSiteEvent(scope(), id, VISIT);

    expect(await rows()).toEqual([
      { day: '2026-01-01', kind: 'visit', target: '', count: 1 },
      { day: '2026-01-02', kind: 'visit', target: '', count: 1 },
    ]);
    expect(await globalCount('2026-01-02')).toBe(1);
  });

  it('stops a site at its daily limit, counting visits and clicks together, and writes nothing more', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, TODAY, 'visit', '', LIMITS.statisticsPerSitePerDay - 2);
    await seed(id, TODAY, 'click', 'nav', 1);

    const last = await countSiteEvent(scope(), id, NAV);
    const over = await countSiteEvent(scope(), id, VISIT);
    const again = await countSiteEvent(scope(), id, HERO);

    expect([last, over, again]).toEqual(['counted', 'limit', 'limit']);
    expect(await rows()).toEqual([
      { day: TODAY, kind: 'click', target: 'nav', count: 2 },
      { day: TODAY, kind: 'visit', target: '', count: LIMITS.statisticsPerSitePerDay - 2 },
    ]);
    expect(await globalCount()).toBe(1);
  });

  it('lets the same site count again the next day', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, TODAY, 'visit', '', LIMITS.statisticsPerSitePerDay);

    clock.now = START + DAY;

    expect(await countSiteEvent(scope(), id, VISIT)).toBe('counted');
  });

  it('stops every site at the limit of the whole product and starts again the next day', async () => {
    const first = await create(ana(), 'ana-site');
    const second = await create(bia(), 'bia-site');
    await exec(
      'insert into auth_limits (key, count, expires_at) values (?, ?, ?)',
      `stats:all:${TODAY}`,
      LIMITS.statisticsPerDay - 1,
      START + DAY,
    );

    const last = await countSiteEvent(scope(), first.id, VISIT);
    const over = await countSiteEvent(scope(), second.id, VISIT);
    clock.now = START + DAY;
    const next = await countSiteEvent(scope(), second.id, VISIT);

    expect([last, over, next]).toEqual(['counted', 'limit', 'counted']);
    expect(await rows()).toHaveLength(2);
    expect(await globalCount()).toBe(LIMITS.statisticsPerDay);
  });

  it('does not let one site use the limit of another', async () => {
    const first = await create(ana(), 'ana-site');
    const second = await create(bia(), 'bia-site');
    await seed(first.id, TODAY, 'visit', '', LIMITS.statisticsPerSitePerDay);

    expect(await countSiteEvent(scope(), first.id, VISIT)).toBe('limit');
    expect(await countSiteEvent(scope(), second.id, VISIT)).toBe('counted');
  });

  it('answers NOT_FOUND for a site that does not exist and leaves no counter behind', async () => {
    const failure = await countSiteEvent(scope(), MISSING, VISIT).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(DbError);
    expect((failure as DbError).code).toBe('NOT_FOUND');
    expect(await globalCount()).toBeUndefined();
    expect(await rows()).toEqual([]);
  });

  it('removes the counters with the site', async () => {
    const { id } = await create(ana(), 'ana-site');
    await countSiteEvent(scope(), id, VISIT);

    await exec('delete from sites where id = ?', id);

    expect(await rows()).toEqual([]);
  });

  it('prepares two statements for an event and none of them scans a table', async () => {
    const { id } = await create(ana(), 'ana-site');
    const queries: string[] = [];

    await countSiteEvent(
      openSiteScope({ d1: countingDatabase(queries), now: () => clock.now }),
      id,
      HERO,
    );

    expect(queries).toHaveLength(2);
    for (const query of queries) {
      const details = await planDetails(query, (marks) =>
        Array.from({ length: marks }, () => TODAY),
      );
      expect(details).not.toMatch(/SCAN (site_stats_daily|auth_limits)/);
    }
  });
});

describe('the table rules', () => {
  it.each([
    ['a visit with a target', ['visit', 'nav', 1]],
    ['an unknown kind', ['view', '', 1]],
    ['a count of zero', ['visit', '', 0]],
    ['a target that is too long', ['click', 'a'.repeat(41), 1]],
  ])('refuses %s', async (_name, [kind, target, count]) => {
    const { id } = await create(ana(), 'ana-site');

    await expect(seed(id, TODAY, String(kind), String(target), Number(count))).rejects.toThrow();
  });

  it('refuses a day that is not written as a date', async () => {
    const { id } = await create(ana(), 'ana-site');

    await expect(seed(id, '2026-1-1', 'visit', '', 1)).rejects.toThrow();
  });

  it('keeps the counters in the primary key, so a first event writes the row and the day index only', async () => {
    const table = await DB.prepare(
      "select sql from sqlite_master where type = 'table' and name = 'site_stats_daily'",
    ).first<{ sql: string }>();
    const indexes = await DB.prepare(
      "select name from pragma_index_list('site_stats_daily') where origin = 'c'",
    ).all<{
      name: string;
    }>();

    expect(table?.sql).toMatch(/WITHOUT ROWID/u);
    expect(indexes.results.map((index) => index.name)).toEqual(['site_stats_daily_day_idx']);
  });
});

describe('reading the numbers', () => {
  it('fills the days without data with zero, oldest first, for each period', async () => {
    const { id } = await create(ana(), 'ana-site');
    clock.now = START + 40 * DAY;
    await countSiteEvent(scope(), id, VISIT);
    await countSiteEvent(scope(), id, NAV);

    for (const range of [7, 30, 90]) {
      const { days } = await readSiteStats(scope(), id, range);
      expect(days).toHaveLength(range);
      expect(days.at(-1)).toEqual({ day: '2026-02-10', visits: 1, clicks: 1 });
      expect(days.slice(0, -1).every((day) => day.visits === 0 && day.clicks === 0)).toBe(true);
      expect(days.map((day) => day.day)).toEqual(
        [...days.map((day) => day.day)].sort((first, second) => first.localeCompare(second)),
      );
    }
  });

  it('leaves out what is older than the period and what belongs to another site', async () => {
    const first = await create(ana(), 'ana-site');
    const second = await create(bia(), 'bia-site');
    await seed(first.id, '2026-01-03', 'visit', '', 5);
    await seed(first.id, '2026-01-09', 'visit', '', 7);
    await seed(second.id, '2026-01-09', 'visit', '', 99);
    clock.now = Date.UTC(2026, 0, 10);

    const week = await readSiteStats(scope(), first.id, 7);
    const month = await readSiteStats(scope(), first.id, 30);

    expect(week.days.reduce((sum, day) => sum + day.visits, 0)).toBe(7);
    expect(month.days.reduce((sum, day) => sum + day.visits, 0)).toBe(12);
  });

  it('adds the clicks of each button over the period, most clicked first, at most 20 buttons', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, '2026-01-01', 'click', 'nav', 2);
    await seed(id, '2026-01-02', 'click', 'nav', 3);
    await seed(id, '2026-01-02', 'click', 'abcdefghij1.cta', 9);
    for (let index = 0; index < 25; index += 1) {
      await seed(id, '2026-01-02', 'click', `abcdefghi${String(index).padStart(2, '0')}.cta`, 1);
    }
    clock.now = Date.UTC(2026, 0, 3);

    const { buttons } = await readSiteStats(scope(), id, 7);

    expect(buttons).toHaveLength(20);
    expect(buttons.slice(0, 2)).toEqual([
      { button: 'abcdefghij1.cta', clicks: 9 },
      { button: 'nav', clicks: 5 },
    ]);
  });

  it('says counting is paused when the site or the product reached today limit', async () => {
    const first = await create(ana(), 'ana-site');
    const second = await create(bia(), 'bia-site');
    await seed(first.id, TODAY, 'visit', '', LIMITS.statisticsPerSitePerDay - 1);

    const before = await readSiteStats(scope(), first.id, 7);
    await seed(first.id, TODAY, 'click', 'nav', 1);
    const atLimit = await readSiteStats(scope(), first.id, 7);
    await exec(
      'insert into auth_limits (key, count, expires_at) values (?, ?, ?)',
      `stats:all:${TODAY}`,
      LIMITS.statisticsPerDay,
      START + DAY,
    );
    const product = await readSiteStats(scope(), second.id, 7);

    expect([before.paused, atLimit.paused, product.paused]).toEqual([false, true, true]);
  });

  it('refuses a period that is not 7, 30 or 90 days', async () => {
    const { id } = await create(ana(), 'ana-site');

    await expect(readSiteStats(scope(), id, 15)).rejects.toThrow();
  });

  it('uses the key of the site for every read', async () => {
    const { id } = await create(ana(), 'ana-site');
    const queries: string[] = [];

    await readSiteStats(
      openSiteScope({ d1: countingDatabase(queries), now: () => clock.now }),
      id,
      90,
    );

    const statements = queries.filter((query) => query.includes('site_stats_daily'));
    expect(statements).toHaveLength(3);
    for (const query of statements) {
      const details = await planDetails(query, (marks) =>
        Array.from({ length: marks }, (_, index) => (index === 0 ? id : TODAY)),
      );
      expect(details).toMatch(/SEARCH site_stats_daily USING (COVERING )?(INDEX|PRIMARY KEY)/);
      expect(details).not.toMatch(/SCAN site_stats_daily/);
    }
  });

  it('reads only the daily totals for the home card', async () => {
    const { id } = await create(ana(), 'ana-site');
    await seed(id, TODAY, 'visit', '', 4);
    const queries: string[] = [];

    const days = await readSiteTotals(
      openSiteScope({ d1: countingDatabase(queries), now: () => clock.now }),
      id,
      7,
    );

    expect(days.at(-1)).toEqual({ day: TODAY, visits: 4, clicks: 0 });
    expect(queries).toHaveLength(1);
  });

  it('says which limit closed the day, the one of the site first', async () => {
    const first = await create(ana(), 'ana-site');
    const second = await create(bia(), 'bia-site');
    expect(await closedLimit(scope(), first.id)).toBeUndefined();

    await seed(first.id, TODAY, 'visit', '', LIMITS.statisticsPerSitePerDay);
    await exec(
      'insert into auth_limits (key, count, expires_at) values (?, ?, ?)',
      `stats:all:${TODAY}`,
      LIMITS.statisticsPerDay,
      START + DAY,
    );

    expect(await closedLimit(scope(), first.id)).toBe('site');
    expect(await closedLimit(scope(), second.id)).toBe('product');
    clock.now = START + DAY;
    expect(await closedLimit(scope(), first.id)).toBeUndefined();
  });

  it('knows whether a site has any numbers, in one indexed read', async () => {
    const first = await create(ana(), 'ana-site');
    const second = await create(bia(), 'bia-site');
    await seed(first.id, TODAY, 'visit', '', 1);
    const queries: string[] = [];

    expect(await hasSiteStats(scope(), first.id)).toBe(true);
    expect(await hasSiteStats(scope(), second.id)).toBe(false);
    await hasSiteStats(
      openSiteScope({ d1: countingDatabase(queries), now: () => clock.now }),
      first.id,
    );
    const details = await planDetails(queries[0] ?? '', (marks) =>
      Array.from({ length: marks }, (_, index) => (index === 0 ? first.id : 1)),
    );
    expect(details).toMatch(/SEARCH site_stats_daily/);
  });
});

describe('retention', () => {
  const OLD = '2025-06-24';
  const KEPT = '2025-06-25';

  it('removes days older than 190 days and keeps the rest, in batches', async () => {
    const { id } = await create(ana(), 'ana-site');
    clock.now = Date.UTC(2026, 0, 1);
    await seed(id, '2025-06-20', 'visit', '', 1);
    await seed(id, OLD, 'visit', '', 1);
    await seed(id, OLD, 'click', 'nav', 1);
    await seed(id, KEPT, 'visit', '', 1);
    await seed(id, TODAY, 'visit', '', 1);

    const first = await purgeSiteStats(DB, { now: clock.now, size: 2 });
    const second = await purgeSiteStats(DB, { now: clock.now, size: 2 });
    const third = await purgeSiteStats(DB, { now: clock.now, size: 2 });

    expect([first, second, third]).toEqual([2, 1, 0]);
    expect((await rows()).map((row) => row.day)).toEqual([KEPT, TODAY]);
  });

  it('keeps day 189 and day 190 and removes day 191, at any hour of the UTC day', async () => {
    const { id } = await create(ana(), 'ana-site');
    clock.now = Date.UTC(2026, 6, 10, 23, 59, 59, 999);
    const day = (age: number) => new Date(clock.now - age * 86_400_000).toISOString().slice(0, 10);
    const [old, edge, near] = [day(191), day(190), day(189)];
    await seed(id, old, 'visit', '', 1);
    await seed(id, edge, 'visit', '', 1);
    await seed(id, near, 'visit', '', 1);

    expect(await purgeSiteStats(DB, { now: clock.now, size: 10 })).toBe(1);
    expect(await purgeSiteStats(DB, { now: clock.now, size: 10 })).toBe(0);
    expect((await rows()).map((row) => row.day)).toEqual([edge, near]);
    clock.now = Date.UTC(2026, 6, 11);
    expect(await purgeSiteStats(DB, { now: clock.now, size: 10 })).toBe(1);
    expect((await rows()).map((row) => row.day)).toEqual([near]);
  });

  it('refuses a batch size outside 1 to 500', async () => {
    await expect(purgeSiteStats(DB, { now: START, size: 0 })).rejects.toThrow();
    await expect(purgeSiteStats(DB, { now: START, size: 501 })).rejects.toThrow();
  });

  it('finds the old days through the index on the day', async () => {
    const queries: string[] = [];

    await purgeSiteStats(countingDatabase(queries), { now: START, size: 5 });
    const details = await planDetails(queries[0] ?? '', (marks) =>
      Array.from({ length: marks }, () => TODAY),
    );

    expect(details).toMatch(
      /SEARCH site_stats_daily USING (COVERING )?INDEX site_stats_daily_day_idx/,
    );
    expect(details).not.toMatch(/SCAN site_stats_daily/);
  });
});
