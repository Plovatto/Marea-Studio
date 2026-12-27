import {
  isReservedSlug,
  siteNameSchema,
  slugFormatSchema,
  slugSchema,
  type Site,
} from '@marea/schema';
import { migrate } from '@marea/schema/migrations';
import { and, asc, desc, eq, gt, isNull, lte, or, sql, type SQL } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { z } from 'zod';
import { dailyCap } from '../auth.ts';
import { batch, ownedSite, type Context } from '../context.ts';
import { DbError, isTakenSlug } from '../errors.ts';
import { uuidv7 } from '../ids.ts';
import { utcDay } from '../day.ts';
import { siteSlugs, sites } from '../schema/index.ts';
import { freeExpiredReservation, isSlugReserved, slugNotReserved } from './deletion.ts';
import { assertNotSuspended } from './suspension.ts';

const SLUG_PERIOD_MS = 30 * 24 * 60 * 60 * 1000;

const limitSchema = z.int().min(1).max(100);

const kvLimitSchema = z.int().min(1).max(999);

const CREATE_SITE_KV_WRITES = 1;

const reserveKvWrites = (now: number, writes: number, limit: number, allowed: SQL) =>
  sql`insert into kv_writes (day, count)
    select ${utcDay(now)}, ${writes} where ${writes} <= ${limit} and ${allowed}
    on conflict (day) do update set count = count + ${writes}
    where count + ${writes} <= ${limit}`;

const freeExpiredSlug = (context: Context, slug: string) =>
  sql`delete from site_slugs where slug = ${slug} and released_at <= ${context.now()}`;

async function claimingSlug<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (isTakenSlug(error)) throw new DbError('SLUG_TAKEN');
    throw error;
  }
}

export async function createSite(
  context: Context,
  input: {
    name: string;
    slug: string;
    site: Site;
    maxSitesPerOwner: number;
    kvDailyLimit: number;
  },
) {
  const name = siteNameSchema.parse(input.name);
  const slug = slugSchema.parse(input.slug);
  const limit = limitSchema.parse(input.maxSitesPerOwner);
  const kvLimit = kvLimitSchema.parse(input.kvDailyLimit);
  const json = JSON.stringify(migrate(input.site));
  const { userId } = context;
  const now = context.now();
  const id = uuidv7(now);
  const created = sql`exists (select 1 from sites where id = ${id})`;
  const underLimit = sql`(select count(*) from sites where owner_user_id = ${userId}) < ${limit}
    and ${slugNotReserved(slug, now)}`;
  const [, , , inserted] = await claimingSlug(() =>
    batch(context, [
      freeExpiredSlug(context, slug),
      freeExpiredReservation(context, slug),
      reserveKvWrites(now, CREATE_SITE_KV_WRITES, kvLimit, underLimit),
      sql`insert into sites (id, owner_user_id, slug, name, status, created_at)
        select ${id}, ${userId}, ${slug}, ${name}, 'draft', ${now}
        where changes() > 0`,
      sql`insert into site_drafts (site_id, json, rev, updated_at)
        select ${id}, ${json}, 1, ${now} where ${created}`,
      sql`insert into site_slugs (slug, site_id, kind)
        select ${slug}, ${id}, 'current' where ${created}`,
    ]),
  );
  if (inserted?.meta.changes === 0) {
    if (await isSlugReserved(context, slug)) throw new DbError('SLUG_TAKEN');
    const owned = await listSites(context);
    throw new DbError(owned.length < limit ? 'ADDRESS_DAILY_LIMIT' : 'LIMIT_REACHED');
  }
  return getSite(context, id);
}

export async function discardSite(context: Context, siteId: string) {
  const result = await context.db
    .delete(sites)
    .where(and(ownedSite(context, siteId), eq(sites.status, 'draft')))
    .run();
  if (result.meta.changes === 0) throw new DbError('NOT_FOUND');
}

export function listSites(context: Context) {
  return context.db
    .select()
    .from(sites)
    .where(eq(sites.ownerUserId, context.userId))
    .orderBy(asc(sites.createdAt), asc(sites.id));
}

export async function isSlugFree(context: Context, slug: string) {
  if (await isSlugReserved(context, slug)) return false;
  const held = await context.db
    .select({ slug: siteSlugs.slug })
    .from(siteSlugs)
    .where(
      and(
        eq(siteSlugs.slug, slug),
        or(isNull(siteSlugs.releasedAt), gt(siteSlugs.releasedAt, context.now())),
      ),
    )
    .get();
  return !held;
}

export async function getSite(context: Context, siteId: string) {
  const site = await context.db.select().from(sites).where(ownedSite(context, siteId)).get();
  if (!site) throw new DbError('NOT_FOUND');
  return site;
}

export async function renameSite(context: Context, siteId: string, input: string) {
  const name = siteNameSchema.parse(input);
  const [renamed] = await batch(context, [
    sql`update sites set name = ${name} where id = ${siteId} and owner_user_id = ${context.userId} and name <> ${name}`,
    sql`update organization set name = ${name} where id = ${siteId} and exists (select 1 from sites where id = ${siteId} and owner_user_id = ${context.userId})`,
  ]);
  const changed = (renamed?.meta.changes ?? 0) > 0;
  if (!changed) await getSite(context, siteId);
  return { name, changed };
}

type SiteRow = Awaited<ReturnType<typeof getSite>>;

export const SLUG_CHANGE_DAILY_LIMIT = 5;

export const HOST_REPAIR_DAILY_LIMIT = 10;

const CHANGE_SLUG_KV_WRITES = 2;

const hostWritesSchema = z.int().min(1).max(CHANGE_SLUG_KV_WRITES);

const changeCap = (context: Context) =>
  dailyCap(context.d1, {
    key: `slug:${context.userId}`,
    max: SLUG_CHANGE_DAILY_LIMIT,
    now: context.now(),
  });

function slugStatements(
  context: Context,
  site: SiteRow,
  change: { slug: string; allowed: SQL; kvLimit: number },
) {
  const { userId } = context;
  const cap = changeCap(context);
  const guard = sql`id = ${site.id} and owner_user_id = ${userId} and slug = ${site.slug}
    and ${change.allowed}`;
  return {
    clear: cap.clear,
    reserve: reserveKvWrites(
      context.now(),
      CHANGE_SLUG_KV_WRITES,
      change.kvLimit,
      sql`exists (select 1 from sites where ${guard}) and ${cap.open}`,
    ),
    spend: cap.spend,
    demote: sql`update site_slugs set kind = 'previous',
      released_at = ${context.now() + SLUG_PERIOD_MS}
      where site_id = ${site.id} and slug = ${site.slug} and changes() > 0`,
    rename: (changedAt: SQL) =>
      sql`update sites set slug = ${change.slug}, slug_changed_at = ${changedAt}
        where ${guard} and changes() > 0`,
  };
}

const outcome = (results: D1Result[], reserveAt: number, renameAt: number) => ({
  reserved: (results[reserveAt]?.meta.changes ?? 0) > 0,
  renamed: (results[renameAt]?.meta.changes ?? 0) > 0,
});

async function takeBackSlug(context: Context, site: SiteRow, slug: string, kvLimit: number) {
  const allowed = sql`exists (select 1 from site_slugs where slug = ${slug}
    and site_id = ${site.id} and released_at > ${context.now()})`;
  const steps = slugStatements(context, site, { slug, allowed, kvLimit });
  const results = await batch(context, [
    steps.clear,
    steps.reserve,
    steps.spend,
    steps.demote,
    steps.rename(sql`slug_changed_at`),
    sql`update site_slugs set kind = 'current', released_at = null
      where slug = ${slug} and site_id = ${site.id}
      and exists (select 1 from sites where id = ${site.id} and slug = ${slug})`,
  ]);
  return outcome(results, 1, 4);
}

async function takeNewSlug(context: Context, site: SiteRow, slug: string, kvLimit: number) {
  const now = context.now();
  const allowed = sql`(slug_changed_at is null or slug_changed_at <= ${now - SLUG_PERIOD_MS})
    and ${slugNotReserved(slug, now)}`;
  const steps = slugStatements(context, site, { slug, allowed, kvLimit });
  const results = await batch(context, [
    freeExpiredSlug(context, slug),
    freeExpiredReservation(context, slug),
    steps.clear,
    steps.reserve,
    steps.spend,
    steps.demote,
    sql`insert into site_slugs (slug, site_id, kind)
      select ${slug}, ${site.id}, 'current' where changes() > 0`,
    steps.rename(sql`${now}`),
  ]);
  return outcome(results, 3, 7);
}

async function refusalOf(context: Context, before: SiteRow, slug: string, reserved: boolean) {
  const latest = await getSite(context, before.id);
  if (await isSlugReserved(context, slug)) return new DbError('SLUG_TAKEN');
  if (reserved || latest.slug !== before.slug) return new DbError('CONFLICT');
  if (await changeCap(context).reached()) return new DbError('SLUG_CHANGE_DAILY_LIMIT');
  return new DbError('ADDRESS_DAILY_LIMIT');
}

export async function changeSlug(
  context: Context,
  siteId: string,
  input: string,
  options: { kvDailyLimit: number },
) {
  const slug = slugFormatSchema.parse(input);
  const kvLimit = kvLimitSchema.parse(options.kvDailyLimit);
  const site = await getSite(context, siteId);
  assertNotSuspended(site);
  if (site.slug === slug) return { ...site, changed: false };
  const now = context.now();
  const owned = await context.db
    .select({ releasedAt: siteSlugs.releasedAt })
    .from(siteSlugs)
    .where(and(eq(siteSlugs.slug, slug), eq(siteSlugs.siteId, siteId)))
    .get();
  const takingBack = (owned?.releasedAt ?? 0) > now;
  if (!takingBack && isReservedSlug(slug)) throw new DbError('SLUG_RESERVED');
  if (!takingBack && !(await isSlugFree(context, slug))) throw new DbError('SLUG_TAKEN');
  const availableAt = site.slugChangedAt === null ? now : site.slugChangedAt + SLUG_PERIOD_MS;
  if (!takingBack && availableAt > now) {
    const latest = await getSite(context, siteId);
    if (latest.slug === slug) return { ...latest, changed: false };
    throw new DbError('SLUG_CHANGE_TOO_SOON', { availableAt });
  }
  const write = takingBack ? takeBackSlug : takeNewSlug;
  const { reserved, renamed } = await claimingSlug(() => write(context, site, slug, kvLimit));
  const result = await getSite(context, siteId);
  if (result.slug === slug) return { ...result, changed: renamed };
  throw await refusalOf(context, site, slug, reserved);
}

export async function findSiteHosts(context: Context, siteId: string) {
  const site = await getSite(context, siteId);
  const previous = await context.db
    .select({ slug: siteSlugs.slug, releasedAt: sql<number>`${siteSlugs.releasedAt}` })
    .from(siteSlugs)
    .where(and(eq(siteSlugs.siteId, site.id), gt(siteSlugs.releasedAt, context.now())))
    .orderBy(desc(siteSlugs.releasedAt))
    .get();
  return { site, previous };
}

export async function reserveHostWrites(
  context: Context,
  siteId: string,
  input: { writes: number; kvDailyLimit: number },
) {
  const writes = hostWritesSchema.parse(input.writes);
  const kvLimit = kvLimitSchema.parse(input.kvDailyLimit);
  await getSite(context, siteId);
  const cap = dailyCap(context.d1, {
    key: `host-repair:${context.userId}`,
    max: HOST_REPAIR_DAILY_LIMIT,
    now: context.now(),
  });
  const owned = sql`exists (select 1 from sites where id = ${siteId}
    and owner_user_id = ${context.userId}) and ${cap.open}`;
  const [, reserved] = await batch(context, [
    cap.clear,
    reserveKvWrites(context.now(), writes, kvLimit, owned),
    cap.spend,
  ]);
  if (reserved?.meta.changes === 0) throw new DbError('ADDRESS_DAILY_LIMIT');
}

const heldLimitSchema = z.int().min(1).max(500);

export function listHeldHosts(d1: D1Database, now: number, limit: number) {
  return drizzle(d1)
    .select({
      siteId: sites.id,
      slug: sites.slug,
      previous: siteSlugs.slug,
      releasedAt: sql<number>`${siteSlugs.releasedAt}`,
    })
    .from(siteSlugs)
    .innerJoin(sites, eq(sites.id, siteSlugs.siteId))
    .where(and(gt(siteSlugs.releasedAt, now), isNull(sites.suspendedAt)))
    .orderBy(asc(siteSlugs.releasedAt))
    .limit(heldLimitSchema.parse(limit));
}

export async function reserveSystemKvWrite(d1: D1Database, now: number, kvDailyLimit: number) {
  const kvLimit = kvLimitSchema.parse(kvDailyLimit);
  const [result] = await batch({ d1 }, [reserveKvWrites(now, 1, kvLimit, sql`1`)]);
  return (result?.meta.changes ?? 0) > 0;
}

export async function purgeExpiredSlugs(d1: D1Database, now: number) {
  const result = await drizzle(d1).delete(siteSlugs).where(lte(siteSlugs.releasedAt, now)).run();
  return result.meta.changes;
}
