import { DbError, renameSite } from '@marea/db';
import { siteNameSchema } from '@marea/schema';
import { z } from 'zod';
import { readTextUpTo } from '../lib/read-up-to.ts';
import { contextFor } from './context.server.ts';
import { parseJson, refuse, siteIdOf } from './json.server.ts';

const MAX_RENAME_BYTES = 1000;

const body = z.strictObject({ name: z.string() });

export async function renameFromRequest(
  request: Request,
  userId: string,
  rawSiteId: string | undefined,
) {
  const siteId = siteIdOf(rawSiteId);
  if (!siteId) return refuse(404, 'site.not_found');
  const text = await readTextUpTo(request, MAX_RENAME_BYTES);
  if (text === undefined) return refuse(400, 'request.invalid');
  const parsed = body.safeParse(parseJson(text));
  if (!parsed.success) return refuse(400, 'request.invalid');
  const name = siteNameSchema.safeParse(parsed.data.name);
  if (!name.success) return refuse(400, 'name.invalid');
  try {
    const saved = await renameSite(contextFor(userId), siteId, name.data);
    return Response.json({ name: saved.name });
  } catch (error) {
    if (error instanceof DbError && error.code === 'NOT_FOUND')
      return refuse(404, 'site.not_found');
    console.error('rename failed');
    return refuse(500, 'error.unexpected');
  }
}
