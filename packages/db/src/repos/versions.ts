import { and, desc, eq, sql } from 'drizzle-orm';
import { inOwnedSite, ownedSite, type Context } from '../context.ts';
import { DbError } from '../errors.ts';
import { sites, siteVersions } from '../schema/index.ts';
import { findDraft, revSchema } from './drafts.ts';

const ownedVersions = (context: Context, siteId: string) =>
  inOwnedSite(context, siteId, siteVersions.siteId);

export function listVersions(context: Context, siteId: string) {
  return context.db
    .select()
    .from(siteVersions)
    .where(ownedVersions(context, siteId))
    .orderBy(desc(siteVersions.version));
}

export async function reserveVersion(context: Context, siteId: string, draftRev: number) {
  const rev = revSchema.parse(draftRev);
  const draft = await findDraft(context, siteId);
  if (rev > draft.rev) throw new DbError('CONFLICT', { currentRev: draft.rev });
  await context.db.run(sql`insert into site_versions
    (site_id, version, r2_prefix, published_at, published_by, draft_rev, state)
    select ${siteId}, next.n, 'sites/' || ${siteId} || '/v' || next.n || '/',
      ${context.now()}, ${context.userId}, ${rev}, 'pending'
    from (select coalesce(max(version), 0) + 1 as n from site_versions where site_id = ${siteId}) as next
    where exists (select 1 from sites where id = ${siteId} and owner_user_id = ${context.userId})
    on conflict (site_id, draft_rev) do nothing`);
  const version = await context.db
    .select()
    .from(siteVersions)
    .where(and(ownedVersions(context, siteId), eq(siteVersions.draftRev, rev)))
    .get();
  if (!version) throw new DbError('NOT_FOUND');
  return version;
}

export async function markVersionLive(context: Context, siteId: string, version: number) {
  const [updated] = await context.db.batch([
    context.db
      .update(siteVersions)
      .set({ state: 'live' })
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
