import { DbError, siteIdSchema } from '@marea/db';
import type { ErrorCode } from '@marea/i18n';
import type { z } from 'zod';

export const refuse = (status: number, error: ErrorCode, params?: Record<string, number>) =>
  Response.json({ error, params }, { status });

export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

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

export const declaredLength = (request: Request) =>
  Number(request.headers.get('content-length') ?? 0);

export async function readSmallJson(request: Request, maxBytes: number): Promise<unknown> {
  if (declaredLength(request) > maxBytes) return undefined;
  const text = await request.text();
  return text.length > maxBytes ? undefined : parseJson(text);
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
