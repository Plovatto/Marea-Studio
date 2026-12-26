import {
  consumeDailyLimit,
  consumeLimit,
  DbError,
  findDraft,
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
import { appEnv } from '../auth/services.server.ts';
import { declaredLength } from '../lib/read-up-to.ts';
import { contextFor } from './context.server.ts';
import { cleanImage } from './image-clean.ts';
import { sniffImage } from './image-format.ts';
import {
  imageHomes,
  PRIVATE_IMAGE_CACHE,
  type ImageHome,
  type ImageHomes,
} from './image-homes.server.ts';
import { refuse, siteIdOf } from './json.server.ts';
import { discardWhenGone } from './storage.server.ts';

export const UPLOADS_PER_HOUR = 30;
export const UPLOADS_PER_DAY = 100;
export const ORPHAN_AGE_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const LIST_LIMIT = 1000;
const HASH_BYTES = 12;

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

interface StoredImage {
  home: ImageHome;
  key: string;
  size: number;
  uploaded: Date;
}

async function storedImages(siteId: string, homes: ImageHomes) {
  const lists = await Promise.all(
    homes.all.map(async (home) => {
      const { objects } = await home.bucket.list({
        prefix: home.prefix(siteId),
        limit: LIST_LIMIT,
      });
      return objects.map(({ key, size, uploaded }): StoredImage => ({ home, key, size, uploaded }));
    }),
  );
  return lists.flat();
}

async function sweepOrphans(context: Context, siteId: string, images: StoredImage[]) {
  const kept = await referencedKeys(context, siteId);
  const cutoff = context.now() - ORPHAN_AGE_MS;
  const orphans = images.filter(
    (image) => !kept.has(image.key) && image.uploaded.getTime() < cutoff,
  );
  await Promise.all(
    [...new Set(orphans.map((image) => image.home))].map((home) =>
      home.bucket.delete(orphans.filter((image) => image.home === home).map((image) => image.key)),
    ),
  );
  const gone = new Set(orphans.map((image) => image.key));
  return images.filter((image) => !gone.has(image.key));
}

function fullness(images: StoredImage[], size: number) {
  if (images.length >= LIMITS.imagesPerSite) {
    return refuse(409, 'image.limit_reached', { max: LIMITS.imagesPerSite });
  }
  const total = images.reduce((sum, image) => sum + image.size, size);
  if (total > LIMITS.siteImageBytes) {
    return refuse(409, 'image.storage_full', { max: LIMITS.siteImageBytes / MEGABYTE });
  }
  return undefined;
}

async function refuseWhenFull(context: Context, siteId: string, size: number, homes: ImageHomes) {
  const images = await storedImages(siteId, homes);
  if (!fullness(images, size)) return undefined;
  return fullness(await sweepOrphans(context, siteId, images), size);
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

async function hashedName(bytes: Uint8Array, format: string) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.slice()));
  const hex = Array.from(digest.subarray(0, HASH_BYTES), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  return `${hex}.${format}`;
}

async function store(context: Context, siteId: string, received: Uint8Array, homes: ImageHomes) {
  const info = sniffImage(received);
  if (!info) return refuse(415, 'image.invalid');
  const sides = [info.width, info.height];
  if (sides.some((side) => side < 1 || side > LIMITS.imageSide)) {
    return tooLarge();
  }
  const bytes = cleanImage(received, info.format);
  if (!bytes || sniffImage(bytes)?.format !== info.format) return refuse(415, 'image.invalid');
  const refused =
    (await withinRate(context.userId)) ??
    (await refuseWhenFull(context, siteId, bytes.byteLength, homes));
  if (refused) return refused;
  const name = await hashedName(bytes, info.format);
  const { upload } = homes;
  const key = `${upload.prefix(siteId)}${name}`;
  await upload.bucket.put(key, bytes, {
    httpMetadata: { contentType: imageTypeOf(name), cacheControl: upload.cacheControl },
  });
  await discardWhenGone([key], () => getSite(context, siteId), upload.bucket);
  return Response.json({ key }, { status: 201 });
}

export async function uploadFromRequest(
  request: Request,
  userId: string,
  rawSiteId: string | undefined,
  homes: ImageHomes = imageHomes(),
) {
  const siteId = siteIdOf(rawSiteId);
  if (!siteId) return refuse(404, 'site.not_found');
  if (declaredLength(request) > LIMITS.imageBytes) return tooLarge();
  try {
    const context = contextFor(userId);
    await getSite(context, siteId);
    const bytes = await readBytes(request, LIMITS.imageBytes);
    if (!bytes) return tooLarge();
    return await store(context, siteId, bytes, homes);
  } catch (error) {
    if (error instanceof DbError && error.code === 'NOT_FOUND') {
      return refuse(404, 'site.not_found');
    }
    console.error('image upload failed');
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
      'cache-control': PRIVATE_IMAGE_CACHE,
      etag: object.httpEtag,
    };
    if (request.headers.get('if-none-match') === object.httpEtag) {
      return new Response(null, { status: 304, headers });
    }
    return new Response(object.body, { headers });
  } catch (error) {
    if (error instanceof DbError && error.code === 'NOT_FOUND') return missing();
    console.error('image read failed');
    return new Response(null, { status: 500, headers: { 'cache-control': 'no-store' } });
  }
}
