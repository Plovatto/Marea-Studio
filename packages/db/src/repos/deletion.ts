import { addressOf } from '@marea/schema';
import { and, count, eq, gt, isNotNull, isNull, ne, or, sql } from 'drizzle-orm';
import { consumeDailyLimit } from '../auth.ts';
import { batch, ownedSite, type Context } from '../context.ts';
import { DbError } from '../errors.ts';
import { deletedSlugs, siteSlugs, sites, subscribers } from '../schema/index.ts';
import { UNLINKED_TTL_MS } from './subscriptions.ts';
import { assertNotSuspended } from './suspension.ts';

export const DELETE_DAILY_LIMIT = 20;

const SLUG_RESERVATION_MS = 15 * 24 * 60 * 60 * 1000;

export const slugNotReserved = (slug: string, now: number) =>
  sql`not exists (select 1 from deleted_slugs where slug = ${slug} and reserved_until > ${now})`;

export const freeExpiredReservation = (context: Context, slug: string) =>
  sql`delete from deleted_slugs where slug = ${slug} and reserved_until <= ${context.now()}`;

export async function isSlugReserved(context: Context, slug: string) {
  const held = await context.db
    .select({ slug: deletedSlugs.slug })
    .from(deletedSlugs)
    .where(and(eq(deletedSlugs.slug, slug), gt(deletedSlugs.reservedUntil, context.now())))
    .get();
  return held !== undefined;
}

function confirms(site: { slug: string; name: string }, confirmation: string) {
  const typed = confirmation.trim().toLowerCase();
  return [site.slug, addressOf(site.slug), site.name.trim().toLowerCase()].includes(typed);
}

function reservedSlugsOf(context: Context, siteId: string) {
  return context.db
    .select({ slug: deletedSlugs.slug })
    .from(deletedSlugs)
    .where(
      and(
        eq(deletedSlugs.siteId, siteId),
        eq(deletedSlugs.ownerUserId, context.userId),
        gt(deletedSlugs.reservedUntil, context.now()),
      ),
    );
}

async function countLiveSubscribers(context: Context, siteId: string) {
  const row = await context.db
    .select({ total: count() })
    .from(subscribers)
    .where(
      and(
        eq(subscribers.siteId, siteId),
        ne(subscribers.status, 'canceled'),
        or(
          isNotNull(subscribers.asaasSubscriptionId),
          gt(subscribers.createdAt, context.now() - UNLINKED_TTL_MS),
        ),
      ),
    )
    .get();
  return row?.total ?? 0;
}

export async function beginDeletion(
  context: Context,
  siteId: string,
  confirmation: string,
  acknowledgeSubscribers = false,
) {
  const site = await context.db.select().from(sites).where(ownedSite(context, siteId)).get();
  if (!site) {
    const reserved = await reservedSlugsOf(context, siteId);
    if (reserved.length === 0) throw new DbError('NOT_FOUND');
    return { state: 'gone' as const, slugs: reserved.map((row) => row.slug) };
  }
  assertNotSuspended(site);
  if (!confirms(site, confirmation)) throw new DbError('DELETE_CONFIRMATION_MISMATCH');
  if (!acknowledgeSubscribers) {
    const live = await countLiveSubscribers(context, siteId);
    if (live > 0) throw new DbError('LIVE_SUBSCRIBERS', { count: live });
  }
  const allowed = await consumeDailyLimit(context.d1, {
    key: `delete:${context.userId}`,
    max: DELETE_DAILY_LIMIT,
    now: context.now(),
  });
  if (!allowed) throw new DbError('DELETE_DAILY_LIMIT');
  const rows = await context.db
    .select({ slug: siteSlugs.slug })
    .from(siteSlugs)
    .where(
      and(
        eq(siteSlugs.siteId, siteId),
        or(isNull(siteSlugs.releasedAt), gt(siteSlugs.releasedAt, context.now())),
      ),
    );
  return { state: 'ready' as const, slugs: rows.map((row) => row.slug) };
}

const noLiveSubscribers = (siteId: string, now: number) =>
  sql`not exists (select 1 from subscribers where site_id = ${siteId} and status <> 'canceled'
    and (asaas_subscription_id is not null or created_at > ${now - UNLINKED_TTL_MS}))`;

export async function finishDeletion(
  context: Context,
  siteId: string,
  acknowledgeSubscribers = false,
) {
  const { userId } = context;
  const now = context.now();
  const owned = sql`exists (select 1 from sites where id = ${siteId} and owner_user_id = ${userId})`;
  const allowed = acknowledgeSubscribers ? sql`1` : noLiveSubscribers(siteId, now);
  await batch(context, [
    sql`insert into deleted_slugs (slug, site_id, owner_user_id, deleted_at, reserved_until)
      select site_slugs.slug, sites.id, sites.owner_user_id, ${now}, ${now + SLUG_RESERVATION_MS}
      from site_slugs join sites on sites.id = site_slugs.site_id
      where sites.id = ${siteId} and sites.owner_user_id = ${userId} and ${allowed}
      and (site_slugs.released_at is null or site_slugs.released_at > ${now})
      on conflict (slug) do update set site_id = excluded.site_id,
        owner_user_id = excluded.owner_user_id, deleted_at = excluded.deleted_at,
        reserved_until = excluded.reserved_until`,
    sql`delete from site_drafts where site_id = ${siteId} and ${owned} and ${allowed}`,
    sql`delete from site_versions where site_id = ${siteId} and ${owned} and ${allowed}`,
    sql`delete from sites where id = ${siteId} and owner_user_id = ${userId} and ${allowed}`,
  ]);
  if (acknowledgeSubscribers) return;
  const remains = await context.db
    .select({ id: sites.id })
    .from(sites)
    .where(ownedSite(context, siteId))
    .get();
  if (!remains) return;
  throw new DbError('LIVE_SUBSCRIBERS', { count: await countLiveSubscribers(context, siteId) });
}
