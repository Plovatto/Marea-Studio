import {
  consumeDailyLimit,
  consumeLimit,
  DbError,
  getSite,
  readDraft,
  type Context,
} from '@marea/db';
import {
  imageKeysOf,
  imageName,
  imagePrefix,
  imageTypeOf,
  LIMITS,
  publishedKey,
} from '@marea/schema';
import { migrate } from '@marea/schema/migrations';
import { appEnv } from '../auth/services.server.ts';
import { contextFor } from './context.server.ts';
import { sniffImage } from './image-format.ts';
import { declaredLength, parseJson, refuse, siteIdOf } from './json.server.ts';
import { discardWhenGone } from './storage.server.ts';

export const UPLOADS_PER_HOUR = 30;
export const UPLOADS_PER_DAY = 100;
export const ORPHAN_AGE_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const LIST_LIMIT = 1000;
const IMMUTABLE = 'private, max-age=31536000, immutable';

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

async function publishedKeys(siteId: string) {
  const json = await (await appEnv().BUCKET.get(publishedKey(siteId)))?.text();
  return json === undefined ? [] : imageKeysOf(migrate(parseJson(json)));
}

async function storedImages(siteId: string) {
  const { objects } = await appEnv().BUCKET.list({
    prefix: imagePrefix(siteId),
    limit: LIST_LIMIT,
  });
  return objects;
}

async function sweepOrphans(context: Context, siteId: string, objects: R2Object[]) {
  const { site } = await readDraft(context, siteId);
  const kept = new Set([...imageKeysOf(site), ...(await publishedKeys(siteId))]);
  const cutoff = context.now() - ORPHAN_AGE_MS;
  const orphans = objects.filter(
    (object) => !kept.has(object.key) && object.uploaded.getTime() < cutoff,
  );
  if (orphans.length > 0) await appEnv().BUCKET.delete(orphans.map((object) => object.key));
  const gone = new Set(orphans.map((object) => object.key));
  return objects.filter((object) => !gone.has(object.key));
}

const fits = (objects: R2Object[], size: number) =>
  objects.length < LIMITS.imagesPerSite &&
  objects.reduce((total, object) => total + object.size, size) <= LIMITS.siteImageBytes;

async function hasRoom(context: Context, siteId: string, size: number) {
  const objects = await storedImages(siteId);
  if (fits(objects, size)) return true;
  return fits(await sweepOrphans(context, siteId, objects), size);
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
  if (!(await hasRoom(context, siteId, bytes.byteLength))) {
    return refuse(409, 'image.limit_reached', { max: LIMITS.imagesPerSite });
  }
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
    await getSite(context, siteId);
    const limited = await withinRate(userId);
    if (limited) return limited;
    const bytes = await readBytes(request, LIMITS.imageBytes);
    if (!bytes) return tooLarge();
    return await store(context, siteId, bytes);
  } catch (error) {
    if (error instanceof DbError && error.code === 'NOT_FOUND') {
      return refuse(404, 'site.not_found');
    }
    console.error('image upload failed');
    return refuse(500, 'error.unexpected');
  }
}

export async function imageFromRequest(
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
    return new Response(object.body, {
      headers: {
        'content-type': imageTypeOf(name.data),
        'cache-control': IMMUTABLE,
        etag: object.httpEtag,
      },
    });
  } catch (error) {
    if (error instanceof DbError && error.code === 'NOT_FOUND') return missing();
    console.error('image read failed');
    return new Response(null, { status: 500, headers: { 'cache-control': 'no-store' } });
  }
}
