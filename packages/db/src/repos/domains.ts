import {
  DOMAIN_LIMITS,
  domainSourceStates,
  type DomainReason,
  type DomainState,
} from '@marea/schema';
import { and, asc, count, eq, inArray, isNotNull, isNull, lte, ne, or, sql } from 'drizzle-orm';
import { consumeDailyLimit } from '../auth.ts';
import { batch, inOwnedSite, ownedSite, type Context, type SiteScope } from '../context.ts';
import { DbError } from '../errors.ts';
import { uuidv7 } from '../ids.ts';
import { domains, sites } from '../schema/index.ts';
import { assertNotSuspended, isSiteSuspended } from './suspension.ts';

export type DomainRow = typeof domains.$inferSelect;

export interface DomainObservation {
  state: DomainState;
  reason?: DomainReason | undefined;
  providerId?: string | null | undefined;
}

async function assertOwned(context: Context, siteId: string) {
  const site = await context.db
    .select({ id: sites.id, suspendedAt: sites.suspendedAt })
    .from(sites)
    .where(ownedSite(context, siteId))
    .get();
  if (!site) throw new DbError('NOT_FOUND');
  return site;
}

const inSite = (context: Context, siteId: string) =>
  and(eq(domains.siteId, siteId), inOwnedSite(context, siteId, domains.siteId));

export async function listDomains(context: Context, siteId: string) {
  await assertOwned(context, siteId);
  return context.db
    .select()
    .from(domains)
    .where(inSite(context, siteId))
    .orderBy(asc(domains.createdAt));
}

export async function readDomain(context: Context, siteId: string, domainId: string) {
  const row = await context.db
    .select()
    .from(domains)
    .where(and(eq(domains.id, domainId), inSite(context, siteId)))
    .get();
  if (!row) throw new DbError('NOT_FOUND');
  return row;
}

export async function countProvedDomains(scope: Pick<SiteScope, 'db'>) {
  const row = await scope.db
    .select({ total: count() })
    .from(domains)
    .where(isNotNull(domains.verifiedAt))
    .get();
  return row?.total ?? 0;
}

async function insertDomain(context: Context, siteId: string, hostname: string) {
  const now = context.now();
  const id = uuidv7(now);
  const challenge = `marea-${crypto.randomUUID().replaceAll('-', '')}`;
  const [inserted, counts] = await batch(context, [
    sql`insert into domains (id, site_id, hostname, state, challenge, created_at, updated_at)
      select ${id}, ${siteId}, ${hostname}, 'pending', ${challenge}, ${now}, ${now}
      where exists (select 1 from sites where id = ${siteId} and owner_user_id = ${context.userId})
      and (select count(*) from domains where site_id = ${siteId}) < ${DOMAIN_LIMITS.perSite}
      on conflict (site_id, hostname) do nothing`,
    sql`select (select count(*) from domains where site_id = ${siteId}) as mine`,
  ]);
  return {
    id,
    created: (inserted?.meta.changes ?? 0) > 0,
    mine: (counts?.results[0] as { mine: number } | undefined)?.mine ?? 0,
  };
}

export async function addDomain(context: Context, siteId: string, hostname: string) {
  assertNotSuspended(await assertOwned(context, siteId));
  const existing = await context.db
    .select()
    .from(domains)
    .where(and(eq(domains.siteId, siteId), eq(domains.hostname, hostname)))
    .get();
  if (existing) return { domain: existing, created: false };
  const allowed = await consumeDailyLimit(context.d1, {
    key: `domain:${context.userId}`,
    max: DOMAIN_LIMITS.dailyAdds,
    now: context.now(),
  });
  if (!allowed) throw new DbError('DOMAIN_DAILY_LIMIT');
  const { id, created, mine } = await insertDomain(context, siteId, hostname);
  const row = await context.db
    .select()
    .from(domains)
    .where(
      created
        ? eq(domains.id, id)
        : and(eq(domains.siteId, siteId), eq(domains.hostname, hostname)),
    )
    .get();
  if (row) return { domain: row, created };
  if (mine >= DOMAIN_LIMITS.perSite) throw new DbError('DOMAIN_SITE_LIMIT');
  throw new DbError('NOT_FOUND');
}

export async function claimDomainCheck(
  context: Context,
  siteId: string,
  domainId: string,
  gapMs: number,
) {
  const now = context.now();
  const [claimed] = await context.db
    .update(domains)
    .set({ checkedAt: now })
    .where(
      and(
        eq(domains.id, domainId),
        inSite(context, siteId),
        or(isNull(domains.checkedAt), lte(domains.checkedAt, now - gapMs)),
      ),
    )
    .returning();
  if (claimed) return claimed;
  await readDomain(context, siteId, domainId);
  return undefined;
}

export interface DomainSweep {
  limit: number;
  pendingGapMs: number;
  staleMs: number;
}

export function claimDomainsToCheck(scope: SiteScope, sweep: DomainSweep) {
  const now = scope.now();
  const due = scope.db
    .select({ id: domains.id })
    .from(domains)
    .where(
      and(
        or(
          and(
            eq(domains.state, 'pending'),
            or(isNull(domains.checkedAt), lte(domains.checkedAt, now - sweep.pendingGapMs)),
          ),
          lte(domains.checkedAt, now - sweep.staleMs),
        ),
        sql`not exists (select 1 from sites where sites.id = ${domains.siteId} and sites.suspended_at is not null)`,
      ),
    )
    .orderBy(asc(sql`coalesce(${domains.checkedAt}, 0)`))
    .limit(sweep.limit);
  return scope.db
    .update(domains)
    .set({ checkedAt: now })
    .where(inArray(domains.id, due))
    .returning();
}

export async function observeDomain(
  scope: SiteScope,
  domainId: string,
  from: DomainState,
  observation: DomainObservation,
) {
  const [row] = await scope.db
    .update(domains)
    .set({
      state: observation.state,
      reason: observation.state === 'error' ? (observation.reason ?? 'provider') : null,
      updatedAt: sql`case when ${domains.state} = ${observation.state} then ${domains.updatedAt} else ${scope.now()} end`,
      ...(observation.providerId === undefined ? {} : { providerId: observation.providerId }),
    })
    .where(
      and(
        eq(domains.id, domainId),
        eq(domains.state, from),
        inArray(domains.state, domainSourceStates(observation.state)),
        observation.state === 'active' ? isNotNull(domains.verifiedAt) : undefined,
      ),
    )
    .returning();
  return row;
}

export async function verifyDomain(scope: SiteScope, domainId: string) {
  const row = await findDomain(scope, domainId);
  if (!row) return undefined;
  if (row.verifiedAt !== null) return { row, evicted: [] };
  if (await isSiteSuspended(scope.d1, row.siteId)) throw new DbError('SITE_SUSPENDED');
  const evicted = await scope.db
    .select()
    .from(domains)
    .where(and(eq(domains.hostname, row.hostname), ne(domains.id, row.id)));
  const now = scope.now();
  const open = sql`(select count(*) from domains where verified_at is not null and hostname <> ${row.hostname}) < ${DOMAIN_LIMITS.total}`;
  await batch(scope, [
    sql`delete from domains where hostname = ${row.hostname} and id <> ${row.id} and ${open}
      and exists (select 1 from domains where id = ${row.id} and verified_at is null)`,
    sql`update domains set verified_at = ${now}, updated_at = ${now}
      where id = ${row.id} and verified_at is null and ${open}`,
  ]);
  const after = await findDomain(scope, row.id);
  if (!after) return undefined;
  if (after.verifiedAt === null) throw new DbError('DOMAIN_FULL');
  return { row: after, evicted };
}

export async function hasProofElsewhere(
  scope: Pick<SiteScope, 'db'>,
  row: Pick<DomainRow, 'id' | 'hostname'>,
) {
  const other = await scope.db
    .select({ id: domains.id })
    .from(domains)
    .where(
      and(
        eq(domains.hostname, row.hostname),
        ne(domains.id, row.id),
        isNotNull(domains.verifiedAt),
      ),
    )
    .get();
  return other !== undefined;
}

export function findDomain(scope: Pick<SiteScope, 'db'>, domainId: string) {
  return scope.db.select().from(domains).where(eq(domains.id, domainId)).get();
}

export async function makeDomainDue(scope: Pick<SiteScope, 'db'>, domainId: string) {
  await scope.db.update(domains).set({ checkedAt: 0 }).where(eq(domains.id, domainId));
}

export async function dropDomain(scope: Pick<SiteScope, 'db'>, domainId: string) {
  const removed = await scope.db
    .delete(domains)
    .where(eq(domains.id, domainId))
    .returning({ id: domains.id });
  return removed.length > 0;
}

export async function removeDomain(context: Context, siteId: string, domainId: string) {
  const removed = await context.db
    .delete(domains)
    .where(and(eq(domains.id, domainId), inSite(context, siteId)))
    .returning({ id: domains.id });
  return removed.length > 0;
}

export async function findActiveDomainSite(scope: Pick<SiteScope, 'db'>, hostname: string) {
  const row = await scope.db
    .select({ siteId: domains.siteId })
    .from(domains)
    .innerJoin(sites, eq(sites.id, domains.siteId))
    .where(
      and(eq(domains.hostname, hostname), eq(domains.state, 'active'), isNull(sites.suspendedAt)),
    )
    .get();
  return row?.siteId;
}
