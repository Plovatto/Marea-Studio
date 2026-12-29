import {
  consumeDailyLimit,
  consumeLimit,
  DbError,
  findDraft,
  assertNotSuspended,
  getSite,
  type Context,
} from '@marea/db';
import {
  imageKeysIn,
  imageName,
  imagePrefix,
  imageTypeOf,
  LIMITS,
  publishedKey,
} from '@marea/schema';
import { logFailure } from '@marea/worker-kit';
import { appEnv } from '../auth/services.server.ts';
import { declaredLength } from '../lib/read-up-to.ts';
import { contextFor } from './context.server.ts';
import { sniffImage } from './image-format.ts';
import { refuse, siteIdOf } from './json.server.ts';
import { discardWhenGone } from './storage.server.ts';

export const UPLOADS_PER_HOUR = 30;
export const UPLOADS_PER_DAY = 100;
export const ORPHAN_AGE_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const LIST_LIMIT = 1000;
const IMMUTABLE = 'private, no-cache';

const tooLarge = () => refuse(413, 'image.too_large');

const missing = () => new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } });

async function readBytes(request: Request, maxBytes: number) {
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return undefined;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

const MEGABYTE = 1024 * 1024;

async function referencedKeys(context: Context, siteId: string) {
  const { json } = await findDraft(context, siteId);
  const published = (await (await appEnv().BUCKET.get(publishedKey(siteId)))?.text()) ?? '';
  return new Set([...imageKeysIn(json), ...imageKeysIn(published)]);
}

async function storedImages(siteId: string) {
  const { objects } = await appEnv().BUCKET.list({
    prefix: imagePrefix(siteId),
    limit: LIST_LIMIT,
  });
  return objects;
}

async function sweepOrphans(context: Context, siteId: string, objects: R2Object[]) {
  const kept = await referencedKeys(context, siteId);
  const cutoff = context.now() - ORPHAN_AGE_MS;
  const orphans = objects.filter(
    (object) => !kept.has(object.key) && object.uploaded.getTime() < cutoff,
  );
  if (orphans.length > 0) await appEnv().BUCKET.delete(orphans.map((object) => object.key));
  const gone = new Set(orphans.map((object) => object.key));
  return objects.filter((object) => !gone.has(object.key));
}

function fullness(objects: R2Object[], size: number) {
  if (objects.length >= LIMITS.imagesPerSite) {
    return refuse(409, 'image.limit_reached', { max: LIMITS.imagesPerSite });
  }
  const total = objects.reduce((sum, object) => sum + object.size, size);
  if (total > LIMITS.siteImageBytes) {
    return refuse(409, 'image.storage_full', { max: LIMITS.siteImageBytes / MEGABYTE });
  }
  return undefined;
}

async function refuseWhenFull(context: Context, siteId: string, size: number) {
  const objects = await storedImages(siteId);
  if (!fullness(objects, size)) return undefined;
  return fullness(await sweepOrphans(context, siteId, objects), size);
}

async function withinRate(userId: string) {
  const { DB } = appEnv();
  const now = Date.now();
  const key = `image:${userId}`;
  if (!(await consumeLimit(DB, { key, max: UPLOADS_PER_HOUR, windowMs: HOUR_MS, now }))) {
    return refuse(429, 'request.rate_limited');
  }
  if (!(await consumeDailyLimit(DB, { key: `${key}:day`, max: UPLOADS_PER_DAY, now }))) {
    return refuse(429, 'image.daily_limit', { max: UPLOADS_PER_DAY });
  }
  return undefined;
}

async function store(context: Context, siteId: string, bytes: Uint8Array) {
  const info = sniffImage(bytes);
  if (!info) return refuse(415, 'image.invalid');
  const sides = [info.width, info.height];
  if (sides.some((side) => side < 1 || side > LIMITS.imageSide)) {
    return tooLarge();
  }
  const refused =
    (await withinRate(context.userId)) ?? (await refuseWhenFull(context, siteId, bytes.byteLength));
  if (refused) return refused;
  const name = `${crypto.randomUUID().replaceAll('-', '').slice(0, 24)}.${info.format}`;
  const key = `${imagePrefix(siteId)}${name}`;
  await appEnv().BUCKET.put(key, bytes, {
    httpMetadata: { contentType: imageTypeOf(name), cacheControl: IMMUTABLE },
  });
  await discardWhenGone([key], () => getSite(context, siteId));
  return Response.json({ key }, { status: 201 });
}

export async function uploadFromRequest(
  request: Request,
  userId: string,
  rawSiteId: string | undefined,
) {
  const siteId = siteIdOf(rawSiteId);
  if (!siteId) return refuse(404, 'site.not_found');
  if (declaredLength(request) > LIMITS.imageBytes) return tooLarge();
  try {
    const context = contextFor(userId);
    assertNotSuspended(await getSite(context, siteId));
    const bytes = await readBytes(request, LIMITS.imageBytes);
    if (!bytes) return tooLarge();
    return await store(context, siteId, bytes);
  } catch (error) {
    if (error instanceof DbError && error.code === 'NOT_FOUND') {
      return refuse(404, 'site.not_found');
    }
    if (error instanceof DbError && error.code === 'SITE_SUSPENDED') {
      return refuse(403, 'site.suspended');
    }
    logFailure('image upload failed', error, siteId);
    return refuse(500, 'error.unexpected');
  }
}

export async function imageFromRequest(
  request: Request,
  userId: string,
  rawSiteId: string | undefined,
  rawName: string | undefined,
) {
  const siteId = siteIdOf(rawSiteId);
  const name = imageName.safeParse(rawName);
  if (!siteId || !name.success) return missing();
  try {
    await getSite(contextFor(userId), siteId);
    const object = await appEnv().BUCKET.get(`${imagePrefix(siteId)}${name.data}`);
    if (!object) return missing();
    const headers = {
      'content-type': imageTypeOf(name.data),
      'cache-control': IMMUTABLE,
      etag: object.httpEtag,
    };
    if (request.headers.get('if-none-match') === object.httpEtag) {
      return new Response(null, { status: 304, headers });
    }
    return new Response(object.body, { headers });
  } catch (error) {
    if (error instanceof DbError && error.code === 'NOT_FOUND') return missing();
    logFailure('image read failed', error, siteId);
    return new Response(null, { status: 500, headers: { 'cache-control': 'no-store' } });
  }
}
