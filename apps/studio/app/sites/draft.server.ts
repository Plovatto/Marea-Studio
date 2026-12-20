import { DbError, getSite, readDraft, revSchema, saveDraft } from '@marea/db';
import type { ErrorCode } from '@marea/i18n';
import { LIMITS, siteSchema, type Site } from '@marea/schema';
import { z } from 'zod';
import { addressOf } from '@marea/schema';
import { creditUsage } from '../ai/credits.server.ts';
import { keyStatus } from '../ai/key.server.ts';
import { contextFor } from './context.server.ts';
import { declaredLength, parseJson, refuse, siteIdOf } from './json.server.ts';
import { publicationOf } from './publish.server.ts';

export const MAX_BODY_BYTES = LIMITS.siteBytes + 1024;

const body = z.strictObject({ rev: revSchema, site: siteSchema });

const bytes = (text: string) => new TextEncoder().encode(text).byteLength;

export async function loadEditor(userId: string, rawSiteId: string | undefined) {
  const siteId = siteIdOf(rawSiteId);
  if (!siteId) throw new Response(null, { status: 404 });
  const context = contextFor(userId);
  try {
    const { id, name, slug } = await getSite(context, siteId);
    const { site, rev } = await readDraft(context, siteId);
    const publication = await publicationOf(context, id, site);
    const [aiUsage, key] = await Promise.all([creditUsage(context, Date.now()), keyStatus(userId)]);
    const aiKeyConnected = key.connected;
    return {
      id,
      name,
      site,
      rev,
      address: addressOf(slug),
      publication,
      aiUsage,
      aiKeyConnected,
    };
  } catch (error) {
    if (error instanceof DbError && error.code === 'NOT_FOUND') {
      throw new Response(null, { status: 404 });
    }
    throw error;
  }
}

const DB_ERRORS: Partial<Record<DbError['code'], [number, ErrorCode]>> = {
  NOT_FOUND: [404, 'site.not_found'],
  CONFLICT: [409, 'draft.conflict'],
  FOREIGN_IMAGE: [400, 'request.invalid'],
};

async function save(userId: string, siteId: string, site: Site, rev: number) {
  try {
    return Response.json(await saveDraft(contextFor(userId), siteId, site, rev));
  } catch (error) {
    const known = error instanceof DbError ? DB_ERRORS[error.code] : undefined;
    if (known) return refuse(...known);
    console.error('draft save failed');
    return refuse(500, 'error.unexpected');
  }
}

export async function saveFromRequest(
  request: Request,
  userId: string,
  rawSiteId: string | undefined,
) {
  const siteId = siteIdOf(rawSiteId);
  if (!siteId) return refuse(404, 'site.not_found');
  if (declaredLength(request) > MAX_BODY_BYTES) {
    return refuse(413, 'draft.too_large');
  }
  const text = await request.text();
  if (bytes(text) > MAX_BODY_BYTES) return refuse(413, 'draft.too_large');
  const parsed = body.safeParse(parseJson(text));
  if (!parsed.success) return refuse(400, 'request.invalid');
  const { site, rev } = parsed.data;
  if (bytes(JSON.stringify(site)) > LIMITS.siteBytes) return refuse(413, 'draft.too_large');
  return save(userId, siteId, site, rev);
}
