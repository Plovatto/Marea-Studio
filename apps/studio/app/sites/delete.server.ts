import { beginDeletion, DbError, DELETE_DAILY_LIMIT, finishDeletion } from '@marea/db';
import { addressOf, hostKey, readHost, siteStoragePrefix } from '@marea/schema';
import { z } from 'zod';
import { appEnv } from '../auth/services.server.ts';
import { domainDeps, releaseSiteDomains, unmapReleasedDomains } from '../domains/domains.server.ts';
import { ProviderUnavailable } from '../domains/provider.server.ts';
import { answerDbError, refuse, type DbErrorMap } from '../lib/responses.server.ts';
import { contextFor } from './context.server.ts';
import { parseSiteRequest } from './json.server.ts';

const MAX_DELETE_BYTES = 1000;
const OBJECTS_PER_ROUND = 1000;
const FIRST_SWEEP_ROUNDS = 6;
const LAST_SWEEP_ROUNDS = 2;

const body = z.strictObject({
  confirm: z.string().max(200),
  acknowledgeSubscribers: z.boolean().optional(),
});

const DB_ERRORS: DbErrorMap = {
  NOT_FOUND: [404, 'site.not_found'],
  SITE_SUSPENDED: [403, 'site.suspended'],
  DELETE_CONFIRMATION_MISMATCH: [400, 'delete.confirmation_mismatch'],
  DELETE_DAILY_LIMIT: [429, 'delete.daily_limit', { max: DELETE_DAILY_LIMIT }],
};

async function emptyBucket(
  bucket: Pick<R2Bucket, 'list' | 'delete'>,
  prefix: string,
  rounds: number,
) {
  for (let round = 0; round < rounds; round += 1) {
    const { objects, truncated } = await bucket.list({ prefix, limit: OBJECTS_PER_ROUND });
    if (objects.length === 0) return true;
    await bucket.delete(objects.map((object) => object.key));
    if (!truncated) return true;
  }
  return false;
}

async function emptyStorage(siteId: string, rounds: number) {
  const { BUCKET, IMAGES } = appEnv();
  const prefix = siteStoragePrefix(siteId);
  const emptied = await Promise.all(
    [BUCKET, ...(IMAGES ? [IMAGES] : [])].map((bucket) => emptyBucket(bucket, prefix, rounds)),
  );
  return emptied.every(Boolean);
}

const unfinished = () => Response.json({ deleted: false }, { status: 202 });

async function releaseHosts(siteId: string, slugs: string[]) {
  const { SITE_HOSTS } = appEnv();
  for (const slug of slugs) {
    const key = hostKey(addressOf(slug));
    const value = await SITE_HOSTS.get(key);
    if (value !== null && readHost(value)?.siteId === siteId) await SITE_HOSTS.delete(key);
  }
}

export async function deleteFromRequest(
  request: Request,
  userId: string,
  rawSiteId: string | undefined,
) {
  const input = await parseSiteRequest(request, rawSiteId, body, MAX_DELETE_BYTES);
  if (input instanceof Response) return input;
  const { siteId, data } = input;
  try {
    const context = contextFor(userId);
    const begun = await beginDeletion(context, siteId, data.confirm, data.acknowledgeSubscribers);
    if (begun.state === 'ready') {
      const deps = domainDeps();
      const released = await releaseSiteDomains(userId, deps, siteId);
      if (!(await emptyStorage(siteId, FIRST_SWEEP_ROUNDS))) return unfinished();
      await finishDeletion(context, siteId, data.acknowledgeSubscribers);
      await unmapReleasedDomains(userId, deps, released);
    }
    if (!(await emptyStorage(siteId, LAST_SWEEP_ROUNDS))) return unfinished();
    await releaseHosts(siteId, begun.slugs);
    return Response.json({ deleted: true });
  } catch (error) {
    if (error instanceof ProviderUnavailable) return refuse(503, 'domain.unavailable');
    if (error instanceof DbError && error.code === 'LIVE_SUBSCRIBERS') {
      return refuse(409, 'delete.live_subscribers', { count: error.count ?? 0 });
    }
    return answerDbError(error, DB_ERRORS, 'site deletion failed', siteId);
  }
}
