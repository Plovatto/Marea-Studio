import { DbError, unpublishSite } from '@marea/db';
import { publishedKey } from '@marea/schema';
import { z } from 'zod';
import { appEnv } from '../auth/services.server.ts';
import { contextFor } from './context.server.ts';
import { readSmallJson, refuse, siteIdOf } from './json.server.ts';

const MAX_UNPUBLISH_BYTES = 100;

const body = z.strictObject({});

export async function unpublishFromRequest(
  request: Request,
  userId: string,
  rawSiteId: string | undefined,
) {
  const siteId = siteIdOf(rawSiteId);
  if (!siteId) return refuse(404, 'site.not_found');
  if (!body.safeParse(await readSmallJson(request, MAX_UNPUBLISH_BYTES)).success) {
    return refuse(400, 'request.invalid');
  }
  try {
    await unpublishSite(contextFor(userId), siteId);
    await appEnv().BUCKET.delete(publishedKey(siteId));
    return Response.json({ unpublished: true });
  } catch (error) {
    if (error instanceof DbError && error.code === 'NOT_FOUND') {
      return refuse(404, 'site.not_found');
    }
    console.error('unpublish failed');
    return refuse(500, 'error.unexpected');
  }
}
