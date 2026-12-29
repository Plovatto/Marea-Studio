import { DbError, siteIdSchema } from '@marea/db';
import type { z } from 'zod';
import { readTextUpTo } from '../lib/read-up-to.ts';
import { parseJson, refuse } from '../lib/responses.server.ts';

export const siteIdOf = (raw: string | undefined) => {
  const parsed = siteIdSchema.safeParse(raw);
  return parsed.success ? parsed.data : undefined;
};

export async function orNotFound<T>(load: () => Promise<T>): Promise<T> {
  try {
    return await load();
  } catch (error) {
    if (error instanceof DbError && error.code === 'NOT_FOUND') {
      throw new Response(null, { status: 404 });
    }
    throw error;
  }
}

export function ownedSiteId(rawSiteId: string | undefined) {
  const siteId = siteIdOf(rawSiteId);
  if (!siteId) throw new Response(null, { status: 404 });
  return siteId;
}

async function readSmallJson(request: Request, maxBytes: number): Promise<unknown> {
  const text = await readTextUpTo(request, maxBytes);
  return text === undefined ? undefined : parseJson(text);
}

export async function parseSiteRequest<S extends z.ZodType>(
  request: Request,
  rawSiteId: string | undefined,
  schema: S,
  maxBytes: number,
) {
  const siteId = siteIdOf(rawSiteId);
  if (!siteId) return refuse(404, 'site.not_found');
  const parsed = schema.safeParse(await readSmallJson(request, maxBytes));
  if (!parsed.success) return refuse(400, 'request.invalid');
  return { siteId, data: parsed.data };
}
