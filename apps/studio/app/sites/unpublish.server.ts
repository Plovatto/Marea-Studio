import {
  assertCanUnpublish,
  DbError,
  UNPUBLISH_DAILY_LIMIT,
  unpublishSite,
  type DbErrorCode,
} from '@marea/db';
import type { ErrorCode } from '@marea/i18n';
import { LANGUAGES, publishedKey, publishedLanguageKeys } from '@marea/schema';
import { logFailure } from '@marea/worker-kit';
import { z } from 'zod';
import { appEnv } from '../auth/services.server.ts';
import { contextFor } from './context.server.ts';
import { readSmallJson, refuse, siteIdOf } from './json.server.ts';

const MAX_UNPUBLISH_BYTES = 100;

const body = z.strictObject({});

const DB_ERRORS: Partial<Record<DbErrorCode, [number, ErrorCode, Record<string, number>?]>> = {
  NOT_FOUND: [404, 'site.not_found'],
  SITE_SUSPENDED: [403, 'site.suspended'],
  CONFLICT: [409, 'draft.conflict'],
  UNPUBLISH_TOO_SOON: [429, 'unpublish.too_soon'],
  UNPUBLISH_DAILY_LIMIT: [429, 'unpublish.daily_limit', { max: UNPUBLISH_DAILY_LIMIT }],
};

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
    const context = contextFor(userId);
    const seen = await assertCanUnpublish(context, siteId);
    await appEnv().BUCKET.delete([
      publishedKey(siteId),
      ...publishedLanguageKeys(siteId, LANGUAGES),
    ]);
    await unpublishSite(context, siteId, seen);
    return Response.json({ unpublished: true });
  } catch (error) {
    const known = error instanceof DbError ? DB_ERRORS[error.code] : undefined;
    if (known) return refuse(...known);
    logFailure('unpublish failed', error, siteId);
    return refuse(500, 'error.unexpected');
  }
}
