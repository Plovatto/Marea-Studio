import {
  changeSlug,
  DbError,
  findSiteHosts,
  reserveHostWrites,
  SLUG_CHANGE_DAILY_LIMIT,
  type Context,
} from '@marea/db';
import { DAY_MS } from '@marea/schema';
import { logFailure } from '@marea/worker-kit';
import { z } from 'zod';
import { appEnv } from '../auth/services.server.ts';
import { slugFormatError } from './address.ts';
import { answerDbError, refuse, type DbErrorMap } from '../lib/responses.server.ts';
import { contextFor } from './context.server.ts';
import { applyHostWrite, hostWrites, outdated } from './hosts.server.ts';
import { parseSiteRequest } from './json.server.ts';

const MAX_ADDRESS_BYTES = 1000;

const body = z.strictObject({ slug: z.string().max(200) });

const DB_ERRORS: DbErrorMap = {
  NOT_FOUND: [404, 'site.not_found'],
  SITE_SUSPENDED: [403, 'site.suspended'],
  SLUG_TAKEN: [409, 'slug.taken'],
  SLUG_RESERVED: [400, 'slug.reserved'],
  CONFLICT: [409, 'draft.conflict'],
  SLUG_CHANGE_DAILY_LIMIT: [429, 'slug.change_daily_limit', { max: SLUG_CHANGE_DAILY_LIMIT }],
  ADDRESS_DAILY_LIMIT: [429, 'address.daily_limit'],
};

async function syncHosts(context: Context, siteId: string, changed: boolean) {
  const { KV_DAILY_WRITE_LIMIT: kvDailyLimit } = appEnv();
  const { site, previous } = await findSiteHosts(context, siteId);
  const wanted = hostWrites(site, previous ? [previous] : [], context.now());
  const writes = changed ? wanted : await outdated(wanted);
  if (!changed && writes.length > 0) {
    await reserveHostWrites(context, siteId, { writes: writes.length, kvDailyLimit });
  }
  try {
    for (const write of writes) await applyHostWrite(write);
    return true;
  } catch (error) {
    logFailure('address host write failed', error, siteId);
    return false;
  }
}

function refusal(error: unknown, now: number, siteId: string) {
  if (error instanceof DbError && error.code === 'SLUG_CHANGE_TOO_SOON') {
    const days = Math.max(1, Math.ceil(((error.availableAt ?? now) - now) / DAY_MS));
    return refuse(429, 'slug.change_too_soon', { days });
  }
  return answerDbError(error, DB_ERRORS, 'address change failed', siteId);
}

export async function changeAddressFromRequest(
  request: Request,
  userId: string,
  rawSiteId: string | undefined,
) {
  const input = await parseSiteRequest(request, rawSiteId, body, MAX_ADDRESS_BYTES);
  if (input instanceof Response) return input;
  const { siteId, data } = input;
  const invalid = slugFormatError(data.slug);
  if (invalid) return refuse(400, invalid);
  const context = contextFor(userId);
  try {
    const kvDailyLimit = appEnv().KV_DAILY_WRITE_LIMIT;
    const { changed } = await changeSlug(context, siteId, data.slug, { kvDailyLimit });
    if (!(await syncHosts(context, siteId, changed))) return refuse(503, 'address.incomplete');
    return Response.json({ slug: data.slug });
  } catch (error) {
    return refusal(error, context.now(), siteId);
  }
}
