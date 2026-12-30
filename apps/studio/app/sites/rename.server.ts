import { renameSite } from '@marea/db';
import { siteNameSchema } from '@marea/schema';
import { z } from 'zod';
import { answerDbError, refuse, type DbErrorMap } from '../lib/responses.server.ts';
import { contextFor } from './context.server.ts';
import { parseSiteRequest } from './json.server.ts';

const MAX_RENAME_BYTES = 1000;

const body = z.strictObject({ name: z.string() });

const DB_ERRORS: DbErrorMap = { NOT_FOUND: [404, 'site.not_found'] };

export async function renameFromRequest(
  request: Request,
  userId: string,
  rawSiteId: string | undefined,
) {
  const input = await parseSiteRequest(request, rawSiteId, body, MAX_RENAME_BYTES);
  if (input instanceof Response) return input;
  const { siteId } = input;
  const name = siteNameSchema.safeParse(input.data.name);
  if (!name.success) return refuse(400, 'name.invalid');
  try {
    const saved = await renameSite(contextFor(userId), siteId, name.data);
    return Response.json({ name: saved.name });
  } catch (error) {
    return answerDbError(error, DB_ERRORS, 'rename failed', siteId);
  }
}
