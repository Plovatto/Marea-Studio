import {
  DbError,
  findLiveVersion,
  markVersionLive,
  PUBLISH_DAILY_LIMIT,
  readDraft,
  reserveVersion,
  revSchema,
  type Context,
} from '@marea/db';
import type { ErrorCode } from '@marea/i18n';
import { sha256Hex } from '@marea/worker-kit';
import {
  fontsMissingGlyphs,
  hasVisibleSection,
  ownsImageKeys,
  publishedKey,
  type Site,
} from '@marea/schema';
import { z } from 'zod';
import { appEnv } from '../auth/services.server.ts';
import type { Publication } from '../features/editor/index.ts';
import { contextFor } from './context.server.ts';
import { readSmallJson, refuse, siteIdOf } from './json.server.ts';

const KEPT_VERSIONS = 20;
const MAX_PUBLISH_BYTES = 100;

const body = z.strictObject({ rev: revSchema });

const DB_ERRORS: Partial<Record<DbError['code'], [number, ErrorCode, Record<string, number>?]>> = {
  NOT_FOUND: [404, 'site.not_found'],
  CONFLICT: [409, 'draft.conflict'],
  FOREIGN_IMAGE: [400, 'request.invalid'],
  PUBLISH_TOO_SOON: [429, 'publish.too_soon'],
  PUBLISH_DAILY_LIMIT: [429, 'publish.daily_limit', { max: PUBLISH_DAILY_LIMIT }],
};

const versionKey = (siteId: string, version: number) =>
  `sites/${siteId}/v${String(version)}/site.json`;

export async function publicationOf(
  context: Context,
  siteId: string,
  site: Site,
): Promise<Publication> {
  const live = await findLiveVersion(context, siteId);
  if (!live) return 'never';
  return live.contentHash === (await sha256Hex(JSON.stringify(site))) ? 'published' : 'changed';
}

async function removeOldVersion(siteId: string, version: number) {
  if (version <= KEPT_VERSIONS) return;
  try {
    await appEnv().BUCKET.delete(versionKey(siteId, version - KEPT_VERSIONS));
  } catch {
    console.error('old version cleanup failed');
  }
}

async function upload(siteId: string, version: number, json: string) {
  const { BUCKET } = appEnv();
  const options = { httpMetadata: { contentType: 'application/json' } };
  await BUCKET.put(versionKey(siteId, version), json, options);
  await BUCKET.put(publishedKey(siteId), json, options);
}

async function publish(context: Context, siteId: string, rev: number) {
  const draft = await readDraft(context, siteId);
  if (draft.rev !== rev) return refuse(409, 'draft.conflict');
  if (!ownsImageKeys(draft.site, siteId)) throw new DbError('FOREIGN_IMAGE');
  if (!hasVisibleSection(draft.site)) return refuse(422, 'publish.no_visible_section');
  if (fontsMissingGlyphs(draft.site).length > 0) {
    return refuse(422, 'publish.font_missing_glyphs');
  }
  const json = JSON.stringify(draft.site);
  const hash = await sha256Hex(json);
  const live = await findLiveVersion(context, siteId);
  if (live?.contentHash === hash) {
    const options = { httpMetadata: { contentType: 'application/json' } };
    const { BUCKET } = appEnv();
    if (!(await BUCKET.head(publishedKey(siteId)))) {
      await BUCKET.put(publishedKey(siteId), json, options);
    }
  } else {
    const { version } = await reserveVersion(context, siteId, rev, hash);
    await upload(siteId, version, json);
    await markVersionLive(context, siteId, version);
    await removeOldVersion(siteId, version);
  }
  return Response.json({ published: true });
}

export async function publishFromRequest(
  request: Request,
  userId: string,
  rawSiteId: string | undefined,
) {
  const siteId = siteIdOf(rawSiteId);
  if (!siteId) return refuse(404, 'site.not_found');
  const parsed = body.safeParse(await readSmallJson(request, MAX_PUBLISH_BYTES));
  if (!parsed.success) return refuse(400, 'request.invalid');
  try {
    return await publish(contextFor(userId), siteId, parsed.data.rev);
  } catch (error) {
    const known = error instanceof DbError ? DB_ERRORS[error.code] : undefined;
    if (known) return refuse(...known);
    console.error('publish failed');
    return refuse(500, 'error.unexpected');
  }
}
