import { and, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { inOwnedSite, ownedSite, type Context } from '../context.ts';
import { consumeDailyLimit } from '../auth.ts';
import { startOfUtcDay } from '../day.ts';
import { DbError } from '../errors.ts';
import { sites, siteVersions } from '../schema/index.ts';
import { findDraft, revSchema } from './drafts.ts';
import { assertNotSuspended } from './suspension.ts';

export const PUBLISH_COOLDOWN_MS = 30_000;
export const PUBLISH_DAILY_LIMIT = 30;
export const UNPUBLISH_DAILY_LIMIT = 30;

const hashSchema = z.string().regex(/^[0-9a-f]{64}$/);

const ownedVersions = (context: Context, siteId: string) =>
  inOwnedSite(context, siteId, siteVersions.siteId);

export function listVersions(context: Context, siteId: string) {
  return context.db
    .select()
    .from(siteVersions)
    .where(ownedVersions(context, siteId))
    .orderBy(desc(siteVersions.version));
}

export function findLiveVersion(context: Context, siteId: string) {
  return context.db
    .select()
    .from(siteVersions)
    .where(and(ownedVersions(context, siteId), eq(siteVersions.state, 'live')))
    .orderBy(desc(siteVersions.version))
    .limit(1)
    .get();
}

async function assertNotSuspendedSite(context: Context, siteId: string) {
  const site = await context.db
    .select({ suspendedAt: sites.suspendedAt })
    .from(sites)
    .where(ownedSite(context, siteId))
    .get();
  if (!site) throw new DbError('NOT_FOUND');
  assertNotSuspended(site);
}

export async function assertCanPublish(context: Context, siteId: string) {
  await assertNotSuspendedSite(context, siteId);
  const now = context.now();
  const versions = await listVersions(context, siteId);
  const today = versions.filter((version) => version.publishedAt >= startOfUtcDay(now)).length;
  if (today >= PUBLISH_DAILY_LIMIT) throw new DbError('PUBLISH_DAILY_LIMIT');
  if (versions.some((version) => version.publishedAt > now - PUBLISH_COOLDOWN_MS)) {
    throw new DbError('PUBLISH_TOO_SOON');
  }
}

export async function reserveVersion(
  context: Context,
  siteId: string,
  draftRev: number,
  contentHash: string,
) {
  const rev = revSchema.parse(draftRev);
  const hash = hashSchema.parse(contentHash);
  const now = context.now();
  const draft = await findDraft(context, siteId);
  if (rev > draft.rev) throw new DbError('CONFLICT', { currentRev: draft.rev });
  await context.db.run(sql`insert into site_versions
    (site_id, version, r2_prefix, published_at, published_by, draft_rev, content_hash, state)
    select ${siteId}, next.n, 'sites/' || ${siteId} || '/v' || next.n || '/',
      ${now}, ${context.userId}, ${rev}, ${hash}, 'pending'
    from (select coalesce(max(version), 0) + 1 as n from site_versions where site_id = ${siteId}) as next
    where exists (select 1 from sites where id = ${siteId} and owner_user_id = ${context.userId}
      and suspended_at is null)
    and not exists (select 1 from site_versions
      where site_id = ${siteId} and published_at > ${now - PUBLISH_COOLDOWN_MS})
    and (select count(*) from site_versions
      where site_id = ${siteId} and published_at >= ${startOfUtcDay(now)}) < ${PUBLISH_DAILY_LIMIT}
    on conflict (site_id, draft_rev) do nothing`);
  const version = await context.db
    .select()
    .from(siteVersions)
    .where(and(ownedVersions(context, siteId), eq(siteVersions.draftRev, rev)))
    .get();
  if (version) return version;
  await assertCanPublish(context, siteId);
  throw new DbError('PUBLISH_TOO_SOON');
}

export async function markVersionLive(context: Context, siteId: string, version: number) {
  const [updated] = await context.db.batch([
    context.db
      .update(siteVersions)
      .set({ state: 'live', publishedAt: context.now() })
      .where(and(ownedVersions(context, siteId), eq(siteVersions.version, version))),
    context.db
      .update(sites)
      .set({ status: 'published' })
      .where(
        and(
          ownedSite(context, siteId),
          sql`exists (select 1 from site_versions where site_id = ${siteId} and version = ${version})`,
        ),
      ),
  ]);
  if (updated.meta.changes === 0) throw new DbError('NOT_FOUND');
}

export async function assertCanUnpublish(context: Context, siteId: string) {
  const owned = await context.db
    .select({ id: sites.id })
    .from(sites)
    .where(ownedSite(context, siteId))
    .get();
  if (!owned) throw new DbError('NOT_FOUND');
  const live = await findLiveVersion(context, siteId);
  if (!live) return undefined;
  if (live.publishedAt > context.now() - PUBLISH_COOLDOWN_MS) {
    throw new DbError('UNPUBLISH_TOO_SOON');
  }
  const allowed = await consumeDailyLimit(context.d1, {
    key: `unpublish:${siteId}`,
    max: UNPUBLISH_DAILY_LIMIT,
    now: context.now(),
  });
  if (!allowed) throw new DbError('UNPUBLISH_DAILY_LIMIT');
  return live;
}

type SeenLive = NonNullable<Awaited<ReturnType<typeof assertCanUnpublish>>>;

export async function unpublishSite(context: Context, siteId: string, seen: SeenLive | undefined) {
  if (!seen) return;
  const stillNewest = sql`exists (select 1 from site_versions where site_id = ${siteId} and version = ${seen.version} and state = 'live' and published_at = ${seen.publishedAt})
    and not exists (select 1 from site_versions where site_id = ${siteId} and state = 'live' and version > ${seen.version})`;
  const [, demoted] = await context.db.batch([
    context.db
      .update(sites)
      .set({ status: 'draft' })
      .where(and(ownedSite(context, siteId), eq(sites.status, 'published'), stillNewest)),
    context.db
      .update(siteVersions)
      .set({ state: 'pending' })
      .where(and(ownedVersions(context, siteId), eq(siteVersions.state, 'live'), stillNewest)),
  ]);
  if (demoted.meta.changes === 0) throw new DbError('CONFLICT');
}
