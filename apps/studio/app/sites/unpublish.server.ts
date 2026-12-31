import { assertCanUnpublish, UNPUBLISH_DAILY_LIMIT, unpublishSite } from '@marea/db';
import { LANGUAGES, publishedKey, publishedLanguageKeys } from '@marea/schema';
import { z } from 'zod';
import { appEnv } from '../auth/services.server.ts';
import { answerDbError, type DbErrorMap } from '../lib/responses.server.ts';
import { contextFor } from './context.server.ts';
import { parseSiteRequest } from './json.server.ts';

const MAX_UNPUBLISH_BYTES = 100;

const body = z.strictObject({});

const DB_ERRORS: DbErrorMap = {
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
  const input = await parseSiteRequest(request, rawSiteId, body, MAX_UNPUBLISH_BYTES);
  if (input instanceof Response) return input;
  const { siteId } = input;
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
    return answerDbError(error, DB_ERRORS, 'unpublish failed', siteId);
  }
}
