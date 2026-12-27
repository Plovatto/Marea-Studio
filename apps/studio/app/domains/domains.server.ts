import {
  addDomain,
  claimDomainCheck,
  claimDomainsToCheck,
  countProvedDomains,
  DbError,
  dropDomain,
  findActiveDomainSite,
  findDomain,
  hasProofElsewhere,
  listDomains,
  makeDomainDue,
  observeDomain,
  openSiteScope,
  readDomain,
  removeDomain,
  reserveSystemKvWrite,
  verifyDomain,
  type DbErrorCode,
  type DomainRow,
  type SiteScope,
} from '@marea/db';
import type { ErrorCode } from '@marea/i18n';
import {
  canMoveDomain,
  challengeNameOf,
  DOMAIN_CNAME_TARGET,
  DOMAIN_LIMITS,
  hostKey,
  parseCustomHostname,
  type DomainReason,
  type DomainState,
} from '@marea/schema';
import { appEnv, http } from '../auth/services.server.ts';
import { errorName } from '../lib/error-name.ts';
import { contextFor } from '../sites/context.server.ts';
import { createCloudflareHostnames } from './cloudflare.server.ts';
import { hasChallenge } from './dns-proof.server.ts';
import {
  ProviderUnavailable,
  type HostnameProvider,
  type ProviderHostname,
} from './provider.server.ts';

const CHECK_GAP_MS = 30_000;
const PENDING_GAP_MS = 10 * 60_000;
const STALE_MS = 24 * 60 * 60_000;
const PENDING_EXPIRES_MS = 7 * 24 * 60 * 60_000;
const ERROR_EXPIRES_MS = 30 * 24 * 60 * 60_000;
const SWEEP_LIMIT = 20;
const SWEEP_CALL_BUDGET = 35;
const WORST_ROW_CALLS = 3;

export interface DomainDeps {
  provider: HostnameProvider | undefined;
  proves: (hostname: string, token: string) => Promise<boolean>;
  kvDailyLimit: number;
  studioHost: string;
}

interface DomainView {
  id: string;
  hostname: string;
  state: DomainState;
  reason: DomainReason | null;
  challengeName: string;
  challenge: string;
}

export type DomainResult =
  | { ok: true; domain?: DomainView }
  | { ok: false; status: number; error: ErrorCode; params?: Record<string, number> };

const failed = (status: number, error: ErrorCode, params?: Record<string, number>) =>
  params
    ? ({ ok: false, status, error, params } as const)
    : ({ ok: false, status, error } as const);

const DB_ERRORS: Partial<Record<DbErrorCode, DomainResult & { ok: false }>> = {
  NOT_FOUND: failed(404, 'site.not_found'),
  SITE_SUSPENDED: failed(403, 'site.suspended'),
  DOMAIN_SITE_LIMIT: failed(409, 'domain.limit_site', { max: DOMAIN_LIMITS.perSite }),
  DOMAIN_FULL: failed(409, 'domain.limit_full'),
  DOMAIN_DAILY_LIMIT: failed(429, 'domain.daily_limit', { max: DOMAIN_LIMITS.dailyAdds }),
};

export function domainDeps(): DomainDeps {
  const {
    CF_API_TOKEN: token,
    CF_ZONE_ID: zoneId,
    KV_DAILY_WRITE_LIMIT,
    BETTER_AUTH_URL,
  } = appEnv();
  return {
    provider: token && zoneId ? createCloudflareHostnames(http, { token, zoneId }) : undefined,
    proves: (hostname, token) => hasChallenge(http, hostname, token),
    kvDailyLimit: KV_DAILY_WRITE_LIMIT,
    studioHost: new URL(BETTER_AUTH_URL).hostname,
  };
}

const viewOf = (row: DomainRow): DomainView => ({
  id: row.id,
  hostname: row.hostname,
  state: row.state,
  reason: row.reason,
  challengeName: challengeNameOf(row.hostname),
  challenge: row.challenge,
});

const viewOrNone = (row: DomainRow | undefined): DomainResult =>
  row ? { ok: true, domain: viewOf(row) } : { ok: true };

function refusal(error: unknown, ...ids: string[]): DomainResult {
  if (error instanceof ProviderUnavailable) return failed(503, 'domain.unavailable');
  const known = error instanceof DbError ? DB_ERRORS[error.code] : undefined;
  if (known) return known;
  console.error('domain request failed', errorName(error), ...ids);
  return failed(500, 'error.unexpected');
}

async function holdMapping(
  scope: SiteScope,
  deps: DomainDeps,
  row: DomainRow,
  seen: ProviderHostname,
) {
  if (seen.state !== 'active' || row.state === 'active') return false;
  const { DB } = appEnv();
  return (await reserveSystemKvWrite(DB, scope.now(), deps.kvDailyLimit)) ? true : undefined;
}

interface HostSync {
  held: boolean;
  force: boolean;
}

async function reconcileHost(scope: SiteScope, deps: DomainDeps, hostname: string, sync: HostSync) {
  const owner = await findActiveDomainSite(scope, hostname);
  const { DB, SITE_HOSTS } = appEnv();
  const key = hostKey(hostname);
  if (owner === undefined) {
    if (sync.force || (await SITE_HOSTS.get(key)) !== null) await SITE_HOSTS.delete(key);
    return;
  }
  if (!sync.force && (await SITE_HOSTS.get(key)) === owner) return;
  if (!sync.held && !(await reserveSystemKvWrite(DB, scope.now(), deps.kvDailyLimit))) return;
  await SITE_HOSTS.put(key, owner);
}

async function reconcileRow(scope: SiteScope, deps: DomainDeps, row: DomainRow, sync: HostSync) {
  try {
    await reconcileHost(scope, deps, row.hostname, sync);
  } catch (error) {
    await makeDomainDue(scope, row.id).catch(() => {
      console.error('domain retry mark failed', row.id);
    });
    throw error;
  }
}

const needsProvider = (row: DomainRow) => row.providerId !== null || row.verifiedAt !== null;

async function releaseProvider(scope: SiteScope, deps: DomainDeps, row: DomainRow) {
  if (!needsProvider(row)) return;
  const { provider } = deps;
  if (!provider) throw new ProviderUnavailable();
  if (await hasProofElsewhere(scope, row)) return;
  const ids = new Set(row.providerId ? [row.providerId] : []);
  const found = await provider.find(row.hostname);
  if (found) ids.add(found);
  for (const providerId of ids) await provider.remove(providerId);
}

async function release(scope: SiteScope, deps: DomainDeps, row: DomainRow) {
  await releaseProvider(scope, deps, row);
  await dropDomain(scope, row.id);
  await reconcileHost(scope, deps, row.hostname, { held: false, force: true });
}

const isExpired = (row: DomainRow, now: number) =>
  (row.state === 'pending' && now - row.updatedAt > PENDING_EXPIRES_MS) ||
  (row.state === 'error' && now - row.updatedAt > ERROR_EXPIRES_MS);

async function forgetLost(
  scope: SiteScope,
  deps: DomainDeps,
  row: DomainRow,
  seen: ProviderHostname,
) {
  if (!seen.providerId || !deps.provider || (await hasProofElsewhere(scope, row))) return;
  await deps.provider.remove(seen.providerId).catch((error: unknown) => {
    console.error('domain provider cleanup failed', errorName(error), row.id);
  });
}

async function settle(
  scope: SiteScope,
  deps: DomainDeps,
  row: DomainRow,
  seen: ProviderHostname,
  automatic: boolean,
): Promise<DomainRow | undefined> {
  if (automatic && row.state === 'error' && seen.state === 'pending') return row;
  if (!canMoveDomain(row.state, seen.state)) {
    await reconcileRow(scope, deps, row, { held: false, force: false });
    return row;
  }
  const held = await holdMapping(scope, deps, row, seen);
  if (held === undefined) return row;
  const updated = await observeDomain(scope, row.id, row.state, seen);
  const current = updated ?? (await findDomain(scope, row.id));
  const force = !current || (updated !== undefined && updated.state !== row.state);
  await reconcileRow(scope, deps, row, { held, force });
  if (!current) await forgetLost(scope, deps, row, seen);
  return current;
}

async function proveFirst(scope: SiteScope, deps: DomainDeps, row: DomainRow) {
  if (!(await deps.proves(row.hostname, row.challenge))) return { proved: false } as const;
  const verified = await verifyDomain(scope, row.id);
  if (!verified) return { proved: true, row: undefined } as const;
  if (verified.evicted.length > 0) {
    await reconcileHost(scope, deps, row.hostname, { held: false, force: true });
  }
  return { proved: true, row: verified.row } as const;
}

async function follow(
  scope: SiteScope,
  deps: DomainDeps,
  row: DomainRow,
  proof: { automatic: boolean; fresh: boolean },
): Promise<DomainRow | undefined> {
  const { provider } = deps;
  if (!provider) throw new ProviderUnavailable();
  const lost = row.state === 'error' && row.reason === 'provider';
  if (proof.automatic && row.state === 'error' && (lost || !row.providerId)) return row;
  const seen =
    row.providerId && !lost
      ? await provider.check(row.providerId)
      : await provider.ensure(row.hostname);
  const activating = seen.state === 'active' && row.state !== 'active';
  if (activating && !proof.fresh && !(await deps.proves(row.hostname, row.challenge))) return row;
  return settle(scope, deps, row, seen, proof.automatic);
}

async function inspect(
  scope: SiteScope,
  deps: DomainDeps,
  row: DomainRow,
  automatic: boolean,
): Promise<DomainRow | undefined> {
  if (!deps.provider) throw new ProviderUnavailable();
  if (isExpired(row, scope.now())) {
    await release(scope, deps, row);
    return undefined;
  }
  if (row.verifiedAt === null) {
    const first = await proveFirst(scope, deps, row);
    if (!first.proved) return row;
    return first.row && follow(scope, deps, first.row, { automatic, fresh: true });
  }
  if (row.state === 'active' && !(await deps.proves(row.hostname, row.challenge))) {
    const lostProof: ProviderHostname = {
      providerId: row.providerId,
      state: 'error',
      reason: 'dns',
    };
    return settle(scope, deps, row, lostProof, automatic);
  }
  return follow(scope, deps, row, { automatic, fresh: false });
}

export async function checkDomain(
  userId: string,
  deps: DomainDeps,
  siteId: string,
  domainId: string,
): Promise<DomainResult> {
  try {
    const context = contextFor(userId);
    const claimed = await claimDomainCheck(context, siteId, domainId, CHECK_GAP_MS);
    if (!claimed) return viewOrNone(await readDomain(context, siteId, domainId));
    return viewOrNone(await inspect(context, deps, claimed, false));
  } catch (error) {
    return refusal(error, siteId, domainId);
  }
}

export async function connectDomain(
  userId: string,
  deps: DomainDeps,
  siteId: string,
  rawHostname: string,
): Promise<DomainResult> {
  const hostname = parseCustomHostname(rawHostname);
  if (!hostname || hostname === deps.studioHost) return failed(400, 'domain.invalid');
  if (!deps.provider) return failed(503, 'domain.unavailable');
  try {
    const context = contextFor(userId);
    const { domain, created } = await addDomain(context, siteId, hostname);
    if (created) return viewOrNone(domain);
    const claimed = await claimDomainCheck(context, siteId, domain.id, CHECK_GAP_MS);
    if (!claimed) return viewOrNone(domain);
    const settled = await inspect(context, deps, claimed, false).catch((error: unknown) => {
      if (error instanceof ProviderUnavailable) return claimed;
      throw error;
    });
    return viewOrNone(settled);
  } catch (error) {
    return refusal(error, siteId);
  }
}

export async function disconnectDomain(
  userId: string,
  deps: DomainDeps,
  siteId: string,
  domainId: string,
): Promise<DomainResult> {
  try {
    const context = contextFor(userId);
    const row = await readDomain(context, siteId, domainId);
    await releaseProvider(context, deps, row);
    await removeDomain(context, siteId, domainId);
    await reconcileHost(context, deps, row.hostname, { held: false, force: true });
    return { ok: true };
  } catch (error) {
    return refusal(error, siteId, domainId);
  }
}

export async function releaseSiteDomains(userId: string, deps: DomainDeps, siteId: string) {
  const context = contextFor(userId);
  const rows = await listDomains(context, siteId);
  for (const row of rows) await releaseProvider(context, deps, row);
  return rows;
}

export async function unmapReleasedDomains(
  userId: string,
  deps: DomainDeps,
  rows: readonly DomainRow[],
) {
  const context = contextFor(userId);
  for (const row of rows) {
    await reconcileHost(context, deps, row.hostname, { held: false, force: true });
  }
}

export async function domainsOverview(userId: string, siteId: string) {
  const deps = domainDeps();
  const context = contextFor(userId);
  const rows = await listDomains(context, siteId);
  return {
    siteId,
    domains: rows.map(viewOf),
    cnameTarget: DOMAIN_CNAME_TARGET,
    available: deps.provider !== undefined,
    full: (await countProvedDomains(context)) >= DOMAIN_LIMITS.total,
    siteFull: rows.length >= DOMAIN_LIMITS.perSite,
  };
}

function metered(deps: DomainDeps, counter: { used: number }): DomainDeps {
  const { provider } = deps;
  const count = <Result>(calls: number, run: () => Promise<Result>) => {
    counter.used += calls;
    return run();
  };
  return {
    ...deps,
    proves: (hostname, token) => count(1, () => deps.proves(hostname, token)),
    provider: provider && {
      ensure: (hostname) => count(2, () => provider.ensure(hostname)),
      find: (hostname) => count(1, () => provider.find(hostname)),
      check: (providerId) => count(1, () => provider.check(providerId)),
      remove: (providerId) => count(1, () => provider.remove(providerId)),
    },
  };
}

export async function syncDomains(now: number) {
  const deps = domainDeps();
  if (!deps.provider) return;
  const scope = openSiteScope({ d1: appEnv().DB, now: () => now });
  const counter = { used: 0 };
  const counted = metered(deps, counter);
  let claimed = 0;
  while (claimed < SWEEP_LIMIT) {
    const room = Math.floor((SWEEP_CALL_BUDGET - counter.used) / WORST_ROW_CALLS);
    if (room < 1) return;
    const rows = await claimDomainsToCheck(scope, {
      limit: Math.min(room, SWEEP_LIMIT - claimed),
      pendingGapMs: PENDING_GAP_MS,
      staleMs: STALE_MS,
    });
    if (rows.length === 0) return;
    claimed += rows.length;
    for (const row of rows) {
      await inspect(scope, counted, row, true).catch((error: unknown) => {
        console.error('domain check failed', errorName(error), row.id);
      });
    }
  }
}
