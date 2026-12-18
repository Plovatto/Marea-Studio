import { siteNameSchema, slugSchema, type Site } from '@marea/schema';
import { migrate } from '@marea/schema/migrations';
import { and, asc, eq, gt, isNull, lte, ne, or, sql, type SQL } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { z } from 'zod';
import { batch, ownedSite, type Context } from '../context.ts';
import { DbError, isTakenSlug } from '../errors.ts';
import { uuidv7 } from '../ids.ts';
import { utcDay } from '../day.ts';
import { siteSlugs, sites } from '../schema/index.ts';
import { freeExpiredReservation, isSlugReserved, slugNotReserved } from './deletion.ts';

const SLUG_PERIOD_MS = 30 * 24 * 60 * 60 * 1000;

const limitSchema = z.int().min(1).max(100);

const kvLimitSchema = z.int().min(1).max(999);

const CREATE_SITE_KV_WRITES = 1;

const reserveKvWrites = (context: Context, writes: number, limit: number, allowed: SQL) =>
  sql`insert into kv_writes (day, count)
    select ${utcDay(context.now())}, ${writes} where ${writes} <= ${limit} and ${allowed}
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
      reserveKvWrites(context, CREATE_SITE_KV_WRITES, kvLimit, underLimit),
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
  const changed = await context.db
    .update(sites)
    .set({ name })
    .where(and(ownedSite(context, siteId), ne(sites.name, name)))
    .returning({ id: sites.id });
  if (changed.length === 0) await getSite(context, siteId);
  return { name, changed: changed.length > 0 };
}

type SiteRow = Awaited<ReturnType<typeof getSite>>;

function slugStatements(context: Context, site: SiteRow, slug: string, allowed: SQL) {
  const { userId } = context;
  const guard = sql`id = ${site.id} and owner_user_id = ${userId} and slug = ${site.slug} and ${allowed}`;
  return {
    unchanged: sql`exists (select 1 from sites where ${guard})`,
    demote: sql`update site_slugs set kind = 'previous',
      released_at = ${context.now() + SLUG_PERIOD_MS}
      where site_id = ${site.id} and slug = ${site.slug}
      and exists (select 1 from sites where ${guard})`,
    rename: (changedAt: SQL) =>
      sql`update sites set slug = ${slug}, slug_changed_at = ${changedAt} where ${guard}`,
  };
}

function takeBackSlug(context: Context, site: SiteRow, slug: string) {
  const reserved = sql`exists (select 1 from site_slugs where slug = ${slug}
    and site_id = ${site.id} and released_at > ${context.now()})`;
  const { demote, rename } = slugStatements(context, site, slug, reserved);
  return batch(context, [
    demote,
    rename(sql`slug_changed_at`),
    sql`update site_slugs set kind = 'current', released_at = null
      where slug = ${slug} and site_id = ${site.id}
      and exists (select 1 from sites where id = ${site.id} and slug = ${slug})`,
  ]);
}

function takeNewSlug(context: Context, site: SiteRow, slug: string) {
  const now = context.now();
  const cooledDown = sql`(slug_changed_at is null or slug_changed_at <= ${now - SLUG_PERIOD_MS})
    and ${slugNotReserved(slug, now)}`;
  const { unchanged, demote, rename } = slugStatements(context, site, slug, cooledDown);
  return batch(context, [
    freeExpiredSlug(context, slug),
    freeExpiredReservation(context, slug),
    demote,
    sql`insert into site_slugs (slug, site_id, kind)
      select ${slug}, ${site.id}, 'current' where ${unchanged}`,
    rename(sql`${now}`),
  ]);
}

export async function changeSlug(context: Context, siteId: string, input: string) {
  const slug = slugSchema.parse(input);
  const site = await getSite(context, siteId);
  if (site.slug === slug) return site;
  if (await isSlugReserved(context, slug)) throw new DbError('SLUG_TAKEN');
  const now = context.now();
  const owned = await context.db
    .select({ releasedAt: siteSlugs.releasedAt })
    .from(siteSlugs)
    .where(and(eq(siteSlugs.slug, slug), eq(siteSlugs.siteId, siteId)))
    .get();
  const takingBack = (owned?.releasedAt ?? 0) > now;
  const availableAt = site.slugChangedAt === null ? now : site.slugChangedAt + SLUG_PERIOD_MS;
  if (!takingBack && availableAt > now) {
    const latest = await getSite(context, siteId);
    if (latest.slug === slug) return latest;
    throw new DbError('SLUG_CHANGE_TOO_SOON', { availableAt });
  }
  const write = takingBack ? takeBackSlug : takeNewSlug;
  await claimingSlug<unknown>(() => write(context, site, slug));
  const result = await getSite(context, siteId);
  if (result.slug !== slug) throw new DbError('CONFLICT');
  return result;
}

export async function purgeExpiredSlugs(d1: D1Database, now: number) {
  const result = await drizzle(d1).delete(siteSlugs).where(lte(siteSlugs.releasedAt, now)).run();
  return result.meta.changes;
}
