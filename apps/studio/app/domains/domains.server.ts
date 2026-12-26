import {
  addDomain,
  claimDomainCheck,
  claimDomainsToCheck,
  countDomains,
  DbError,
  listDomains,
  observeDomain,
  openSiteScope,
  readDomain,
  removeDomain,
  reserveSystemKvWrite,
  type DbErrorCode,
  type DomainRow,
  type SiteScope,
} from '@marea/db';
import type { ErrorCode } from '@marea/i18n';
import {
  canMoveDomain,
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
import {
  ProviderUnavailable,
  type HostnameProvider,
  type ProviderHostname,
} from './provider.server.ts';

const CHECK_GAP_MS = 30_000;
const PENDING_GAP_MS = 10 * 60_000;
const STALE_MS = 24 * 60 * 60_000;
const PENDING_EXPIRES_MS = 7 * 24 * 60 * 60_000;
const SWEEP_LIMIT = 20;

export interface DomainDeps {
  provider: HostnameProvider | undefined;
  kvDailyLimit: number;
  studioHost: string;
}

interface DomainView {
  id: string;
  hostname: string;
  state: DomainState;
  reason: DomainReason | null;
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
    kvDailyLimit: KV_DAILY_WRITE_LIMIT,
    studioHost: new URL(BETTER_AUTH_URL).hostname,
  };
}

const viewOf = (row: DomainRow): DomainView => ({
  id: row.id,
  hostname: row.hostname,
  state: row.state,
  reason: row.reason,
});

function refusal(error: unknown): DomainResult {
  if (error instanceof ProviderUnavailable) return failed(503, 'domain.unavailable');
  const known = error instanceof DbError ? DB_ERRORS[error.code] : undefined;
  if (known) return known;
  console.error('domain request failed');
  return failed(500, 'error.unexpected');
}

async function moveHost(
  scope: { now: () => number },
  deps: DomainDeps,
  row: Pick<DomainRow, 'hostname' | 'siteId'>,
  on: boolean,
) {
  const write = { key: hostKey(row.hostname), siteId: row.siteId, value: on ? row.siteId : null };
  const [stale] = await outdated([write]);
  if (!stale) return true;
  const { DB } = appEnv();
  if (!(await reserveSystemKvWrite(DB, scope.now(), deps.kvDailyLimit))) return false;
  await applyHostWrite(stale);
  return true;
}

const expired = (row: DomainRow, seen: ProviderHostname, now: number) =>
  row.state === 'pending' && seen.state === 'pending' && now - row.updatedAt > PENDING_EXPIRES_MS;

async function settle(
  scope: SiteScope,
  deps: DomainDeps,
  row: DomainRow,
  seen: ProviderHostname,
): Promise<DomainRow> {
  const next: ProviderHostname = expired(row, seen, scope.now())
    ? { providerId: seen.providerId, state: 'error', reason: 'dns' }
    : seen;
  if (!canMoveDomain(row.state, next.state)) return row;
  const wasActive = row.state === 'active';
  const touchesHost = next.state === 'active' || wasActive;
  if (touchesHost && !(await moveHost(scope, deps, row, next.state === 'active'))) return row;
  return (await observeDomain(scope, row.id, next)) ?? row;
}

async function inspect(scope: SiteScope, deps: DomainDeps, row: DomainRow): Promise<DomainRow> {
  if (!deps.provider) throw new ProviderUnavailable();
  const lost = row.state === 'error' && row.reason === 'provider';
  const seen =
    row.providerId && !lost
      ? await deps.provider.check(row.providerId)
      : await deps.provider.ensure(row.hostname);
  return settle(scope, deps, row, seen);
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
    if (!claimed) return { ok: true, domain: viewOf(await readDomain(context, siteId, domainId)) };
    return { ok: true, domain: viewOf(await inspect(context, deps, claimed)) };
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
    if (!claimed) return { ok: true, domain: viewOf(domain) };
    const settled = await inspect(context, deps, claimed).catch((error: unknown) => {
      if (error instanceof ProviderUnavailable) return claimed;
      throw error;
    });
    return { ok: true, domain: viewOf(settled) };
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
    if (row.providerId) {
      if (!deps.provider) return failed(503, 'domain.unavailable');
      await deps.provider.remove(row.providerId);
    }
    if (!(await moveHost(context, deps, row, false))) return failed(503, 'domain.unavailable');
    await removeDomain(context, siteId, domainId);
    return { ok: true };
  } catch (error) {
    return refusal(error);
  }
}

export async function releaseSiteDomains(userId: string, deps: DomainDeps, siteId: string) {
  const context = contextFor(userId);
  const rows = await listDomains(context, siteId);
  for (const row of rows) {
    if (row.providerId) {
      if (!deps.provider) throw new ProviderUnavailable();
      await deps.provider.remove(row.providerId);
    }
    await moveHost(context, deps, row, false);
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
    await inspect(scope, deps, row).catch(() => {
      console.error('domain check failed');
    });
  }
}
