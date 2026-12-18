import {
  changeSlug,
  DbError,
  findSiteHosts,
  reserveHostWrites,
  SLUG_CHANGE_DAILY_LIMIT,
  type Context,
  type DbErrorCode,
} from '@marea/db';
import type { ErrorCode } from '@marea/i18n';
import { addressOf, hostKey, hostRedirect } from '@marea/schema';
import { z } from 'zod';
import { appEnv } from '../auth/services.server.ts';
import { slugError } from './address.ts';
import { contextFor } from './context.server.ts';
import { parseSiteRequest, refuse } from './json.server.ts';

const MAX_ADDRESS_BYTES = 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_REDIRECT_MS = 5 * 60 * 1000;

const body = z.strictObject({ slug: z.string().max(200) });

const DB_ERRORS: Partial<Record<DbErrorCode, [number, ErrorCode, Record<string, number>?]>> = {
  NOT_FOUND: [404, 'site.not_found'],
  SLUG_TAKEN: [409, 'slug.taken'],
  CONFLICT: [409, 'draft.conflict'],
  SLUG_CHANGE_DAILY_LIMIT: [429, 'slug.change_daily_limit', { max: SLUG_CHANGE_DAILY_LIMIT }],
  ADDRESS_DAILY_LIMIT: [429, 'address.daily_limit'],
};

interface HostWrite {
  key: string;
  value: string;
  expiration?: number;
}

function hostWrites(hosts: Awaited<ReturnType<typeof findSiteHosts>>, now: number) {
  const { site, previous } = hosts;
  const writes: HostWrite[] = [{ key: hostKey(addressOf(site.slug)), value: site.id }];
  if (previous && previous.releasedAt - now > MIN_REDIRECT_MS) {
    writes.push({
      key: hostKey(addressOf(previous.slug)),
      value: hostRedirect(site.id, site.slug),
      expiration: Math.floor(previous.releasedAt / 1000),
    });
  }
  return writes;
}

async function outdated(writes: HostWrite[]) {
  const { SITE_HOSTS } = appEnv();
  const values = await Promise.all(writes.map((write) => SITE_HOSTS.get(write.key)));
  return writes.filter((write, index) => values[index] !== write.value);
}

async function syncHosts(context: Context, siteId: string, changed: boolean) {
  const { SITE_HOSTS, KV_DAILY_WRITE_LIMIT: kvDailyLimit } = appEnv();
  const wanted = hostWrites(await findSiteHosts(context, siteId), context.now());
  const writes = changed ? wanted : await outdated(wanted);
  if (!changed && writes.length > 0) {
    await reserveHostWrites(context, siteId, { writes: writes.length, kvDailyLimit });
  }
  try {
    for (const { key, value, expiration } of writes) {
      await SITE_HOSTS.put(key, value, expiration === undefined ? undefined : { expiration });
    }
    return true;
  } catch {
    console.error('address host write failed');
    return false;
  }
}

function refusal(error: unknown, now: number) {
  if (error instanceof DbError && error.code === 'SLUG_CHANGE_TOO_SOON') {
    const days = Math.max(1, Math.ceil(((error.availableAt ?? now) - now) / DAY_MS));
    return refuse(429, 'slug.change_too_soon', { days });
  }
  const known = error instanceof DbError ? DB_ERRORS[error.code] : undefined;
  if (known) return refuse(...known);
  console.error('address change failed');
  return refuse(500, 'error.unexpected');
}

export async function changeAddressFromRequest(
  request: Request,
  userId: string,
  rawSiteId: string | undefined,
) {
  const input = await parseSiteRequest(request, rawSiteId, body, MAX_ADDRESS_BYTES);
  if (input instanceof Response) return input;
  const { siteId, data } = input;
  const invalid = slugError(data.slug);
  if (invalid) return refuse(400, invalid);
  const context = contextFor(userId);
  try {
    const kvDailyLimit = appEnv().KV_DAILY_WRITE_LIMIT;
    const { changed } = await changeSlug(context, siteId, data.slug, { kvDailyLimit });
    if (!(await syncHosts(context, siteId, changed))) return refuse(503, 'address.incomplete');
    return Response.json({ slug: data.slug });
  } catch (error) {
    return refusal(error, context.now());
  }
}
