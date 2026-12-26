import {
  addDomain,
  claimDomainCheck,
  claimDomainsToCheck,
  countDomains,
  DbError,
  dropDomain,
  findDomain,
  listDomains,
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
import { contextFor } from '../sites/context.server.ts';
import { applyHostWrite, outdated } from '../sites/hosts.server.ts';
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
  verified: boolean;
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
  DOMAIN_TAKEN: failed(409, 'domain.taken'),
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
  verified: row.verifiedAt !== null,
  challengeName: row.verifiedAt === null ? challengeNameOf(row.hostname) : '',
  challenge: row.verifiedAt === null ? row.challenge : '',
});

const viewOrNone = (row: DomainRow | undefined): DomainResult =>
  row ? { ok: true, domain: viewOf(row) } : { ok: true };

function refusal(error: unknown): DomainResult {
  if (error instanceof ProviderUnavailable) return failed(503, 'domain.unavailable');
  const known = error instanceof DbError ? DB_ERRORS[error.code] : undefined;
  if (known) return known;
  console.error('domain request failed');
  return failed(500, 'error.unexpected');
}

async function mapHost(scope: SiteScope, deps: DomainDeps, row: DomainRow) {
  const write = { key: hostKey(row.hostname), siteId: row.siteId, value: row.siteId };
  const [stale] = await outdated([write]);
  if (!stale) return true;
  const { DB } = appEnv();
  if (!(await reserveSystemKvWrite(DB, scope.now(), deps.kvDailyLimit))) return false;
  await applyHostWrite(stale);
  return true;
}

const unmapHost = (row: Pick<DomainRow, 'hostname'>) =>
  appEnv().SITE_HOSTS.delete(hostKey(row.hostname));

async function unmapStale(row: Pick<DomainRow, 'hostname' | 'siteId'>) {
  const write = { key: hostKey(row.hostname), siteId: row.siteId, value: null };
  const [stale] = await outdated([write]);
  if (stale) await applyHostWrite(stale);
}

const needsProvider = (row: DomainRow) => row.providerId !== null || row.verifiedAt !== null;

async function releaseProvider(deps: DomainDeps, row: DomainRow) {
  if (!needsProvider(row)) return;
  if (!deps.provider) throw new ProviderUnavailable();
  const providerId = row.providerId ?? (await deps.provider.find(row.hostname));
  if (providerId) await deps.provider.remove(providerId);
}

async function release(scope: SiteScope, deps: DomainDeps, row: DomainRow) {
  await releaseProvider(deps, row);
  if (row.state === 'active') await unmapHost(row);
  await dropDomain(scope, row.id);
}

const isExpired = (row: DomainRow, now: number) =>
  (row.state === 'pending' && now - row.updatedAt > PENDING_EXPIRES_MS) ||
  (row.state === 'error' && now - row.updatedAt > ERROR_EXPIRES_MS);

async function forgetLost(deps: DomainDeps, row: DomainRow, seen: ProviderHostname) {
  await unmapStale(row);
  if (seen.providerId && deps.provider) {
    await deps.provider.remove(seen.providerId).catch(() => {
      console.error('domain provider cleanup failed');
    });
  }
}

async function settle(
  scope: SiteScope,
  deps: DomainDeps,
  row: DomainRow,
  seen: ProviderHostname,
  automatic: boolean,
): Promise<DomainRow | undefined> {
  if (automatic && row.state === 'error' && seen.state === 'pending') return row;
  if (!canMoveDomain(row.state, seen.state)) return row;
  if (seen.state === 'active') {
    if (!(await mapHost(scope, deps, row))) return row;
  } else if (row.state === 'active') {
    await unmapHost(row);
  }
  const updated = await observeDomain(scope, row.id, row.state, seen);
  const current = updated ?? (await findDomain(scope, row.id));
  if (!current) {
    await forgetLost(deps, row, seen);
    return undefined;
  }
  if (seen.state === 'active' && current.state !== 'active') await unmapHost(current);
  return current;
}

async function inspect(
  scope: SiteScope,
  deps: DomainDeps,
  row: DomainRow,
  automatic: boolean,
): Promise<DomainRow | undefined> {
  const { provider } = deps;
  if (!provider) throw new ProviderUnavailable();
  if (isExpired(row, scope.now())) {
    await release(scope, deps, row);
    return undefined;
  }
  let current: DomainRow | undefined = row;
  if (current.verifiedAt === null) {
    if (!(await deps.proves(current.hostname, current.challenge))) return current;
    current = await verifyDomain(scope, current.id);
    if (!current) return undefined;
  }
  const lost = current.state === 'error' && current.reason === 'provider';
  const seen =
    current.providerId && !lost
      ? await provider.check(current.providerId)
      : await provider.ensure(current.hostname);
  return settle(scope, deps, current, seen, automatic);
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
    return refusal(error);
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
    const { domain } = await addDomain(context, siteId, hostname);
    const claimed = await claimDomainCheck(context, siteId, domain.id, CHECK_GAP_MS);
    if (!claimed) return viewOrNone(domain);
    const settled = await inspect(context, deps, claimed, false).catch((error: unknown) => {
      if (error instanceof ProviderUnavailable) return claimed;
      throw error;
    });
    return viewOrNone(settled);
  } catch (error) {
    return refusal(error);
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
    await releaseProvider(deps, row);
    if (row.state === 'active') await unmapHost(row);
    await removeDomain(context, siteId, domainId);
    return { ok: true };
  } catch (error) {
    return refusal(error);
  }
}

export async function releaseSiteDomains(userId: string, deps: DomainDeps, siteId: string) {
  const context = contextFor(userId);
  for (const row of await listDomains(context, siteId)) {
    await releaseProvider(deps, row);
    if (row.state === 'active') await unmapHost(row);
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
    full: (await countDomains(context)) >= DOMAIN_LIMITS.total,
    siteFull: rows.length >= DOMAIN_LIMITS.perSite,
  };
}

export async function syncDomains(now: number) {
  const deps = domainDeps();
  if (!deps.provider) return;
  const scope = openSiteScope({ d1: appEnv().DB, now: () => now });
  const rows = await claimDomainsToCheck(scope, {
    limit: SWEEP_LIMIT,
    pendingGapMs: PENDING_GAP_MS,
    staleMs: STALE_MS,
  });
  for (const row of rows) {
    await inspect(scope, deps, row, true).catch(() => {
      console.error('domain check failed');
    });
  }
}
