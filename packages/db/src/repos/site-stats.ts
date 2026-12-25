import { LIMITS, STATISTICS_RANGES, type StatisticsRequest } from '@marea/schema';
import { and, between, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { batch, type SiteScope } from '../context.ts';
import { startOfUtcDay, utcDay } from '../day.ts';
import { DbError, isMissingSite } from '../errors.ts';
import { siteIdSchema } from '../ids.ts';
import { authLimits, siteStatsDaily } from '../schema/index.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

const MAX_PURGE_BATCH = 500;

const MAX_BUTTONS = 20;

interface StatisticsDay {
  day: string;
  visits: number;
  clicks: number;
}

const rangeSchema = z.literal(STATISTICS_RANGES);

const globalKey = (now: number) => `stats:all:${utcDay(now)}`;

export async function countSiteEvent(
  scope: SiteScope,
  siteId: string,
  event: StatisticsRequest,
): Promise<'counted' | 'limit'> {
  const site = siteIdSchema.parse(siteId);
  const now = scope.now();
  const day = utcDay(now);
  const key = globalKey(now);
  const target = event.kind === 'click' ? event.button : '';
  const siteOpen = sql`coalesce((select sum(site_stats_daily.count) from site_stats_daily where site_id = ${site} and day = ${day}), 0) < ${LIMITS.statisticsPerSitePerDay}`;
  const spend = sql`insert into auth_limits (key, count, expires_at)
    select ${key}, 1, ${startOfUtcDay(now) + DAY_MS} where ${siteOpen}
    on conflict (key) do update set count = count + 1
    where count < ${LIMITS.statisticsPerDay} and ${siteOpen}`;
  const record = sql`insert into site_stats_daily (site_id, day, kind, target, count)
    select ${site}, ${day}, ${event.kind}, ${target}, 1 where changes() > 0
    on conflict (site_id, day, kind, target) do update set count = count + 1`;
  try {
    const [, written] = await batch(scope, [spend, record]);
    return (written?.meta.changes ?? 0) > 0 ? 'counted' : 'limit';
  } catch (error) {
    if (isMissingSite(error)) throw new DbError('NOT_FOUND');
    throw error;
  }
}

export async function readSiteStats(scope: SiteScope, siteId: string, rawRange: number) {
  const site = siteIdSchema.parse(siteId);
  const range = rangeSchema.parse(rawRange);
  const now = scope.now();
  const today = utcDay(now);
  const first = utcDay(now - (range - 1) * DAY_MS);
  const inRange = and(eq(siteStatsDaily.siteId, site), between(siteStatsDaily.day, first, today));
  const perDay = await scope.db
    .select({
      day: siteStatsDaily.day,
      kind: siteStatsDaily.kind,
      total: sql<number>`sum(${siteStatsDaily.count})`,
    })
    .from(siteStatsDaily)
    .where(inRange)
    .groupBy(siteStatsDaily.day, siteStatsDaily.kind);
  const clicks = sql<number>`sum(${siteStatsDaily.count})`;
  const perButton = await scope.db
    .select({ button: siteStatsDaily.target, clicks })
    .from(siteStatsDaily)
    .where(and(inRange, eq(siteStatsDaily.kind, 'click')))
    .groupBy(siteStatsDaily.target)
    .orderBy(desc(clicks), siteStatsDaily.target)
    .limit(MAX_BUTTONS);
  const everyone = await scope.db
    .select({ count: authLimits.count })
    .from(authLimits)
    .where(eq(authLimits.key, globalKey(now)))
    .get();
  const days: StatisticsDay[] = Array.from({ length: range }, (_, index) => ({
    day: utcDay(startOfUtcDay(now) - (range - 1 - index) * DAY_MS),
    visits: 0,
    clicks: 0,
  }));
  for (const row of perDay) {
    const entry = days.find((candidate) => candidate.day === row.day);
    if (entry === undefined) continue;
    if (row.kind === 'visit') entry.visits = row.total;
    else entry.clicks = row.total;
  }
  const latest = days.at(-1);
  const siteToday = (latest?.visits ?? 0) + (latest?.clicks ?? 0);
  return {
    days,
    buttons: perButton,
    paused:
      siteToday >= LIMITS.statisticsPerSitePerDay ||
      (everyone?.count ?? 0) >= LIMITS.statisticsPerDay,
  };
}

export async function hasSiteStats(scope: SiteScope, siteId: string) {
  const row = await scope.db
    .select({ day: siteStatsDaily.day })
    .from(siteStatsDaily)
    .where(eq(siteStatsDaily.siteId, siteIdSchema.parse(siteId)))
    .limit(1)
    .get();
  return row !== undefined;
}

export async function purgeSiteStats(
  d1: D1Database,
  input: { now: number; size: number },
): Promise<number> {
  const size = z.int().min(1).max(MAX_PURGE_BATCH).parse(input.size);
  const before = utcDay(input.now - LIMITS.statisticsRetentionDays * DAY_MS);
  const [result] = await batch({ d1 }, [
    sql`delete from site_stats_daily where rowid in (
      select rowid from site_stats_daily where day < ${before} order by day limit ${size}
    )`,
  ]);
  return result?.meta.changes ?? 0;
}
