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
  DAY_MS,
  HOUR_MS,
  imageKeysIn,
  imageName,
  imagePrefix,
  imageTypeOf,
  LIMITS,
  publishedKey,
  smallImagePrefix,
} from '@marea/schema';
import { logFailure } from '@marea/worker-kit';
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
import { answerDbError, refuse, type DbErrorMap } from '../lib/responses.server.ts';
import { siteIdOf } from './json.server.ts';
import { discardWhenGone } from './storage.server.ts';

export const UPLOADS_PER_HOUR = 30;
export const UPLOADS_PER_DAY = 100;
export const ORPHAN_AGE_MS = DAY_MS;
const LIST_LIMIT = 1000;
const HASH_BYTES = 12;

const UPLOAD_DB_ERRORS: DbErrorMap = {
  NOT_FOUND: [404, 'site.not_found'],
  SITE_SUSPENDED: [403, 'site.suspended'],
};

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
const SMALL_SHARE_OF_SITE = 4;
const SMALL_RATE_KIND = 'image-small';

const nameOf = (key: string) => key.slice(key.lastIndexOf('/') + 1);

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
    [...new Set(orphans.map((image) => image.home))].map((home) => {
      const legacy = home.prefix(siteId) === imagePrefix(siteId);
      const keys = orphans
        .filter((image) => image.home === home)
        .flatMap((image) =>
          legacy ? [image.key, `${smallImagePrefix(siteId)}${nameOf(image.key)}`] : [image.key],
        );
      return home.bucket.delete(keys);
    }),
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

async function withinRate(userId: string, kind = 'image') {
  const { DB } = appEnv();
  const now = Date.now();
  const key = `${kind}:${userId}`;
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

async function storeSmall(context: Context, siteId: string, rawName: string, bytes: Uint8Array) {
  const name = imageName.safeParse(rawName);
  if (!name.success) return refuse(404, 'image.invalid');
  const info = sniffImage(bytes);
  if (!info || !name.data.endsWith(`.${info.format}`)) return refuse(415, 'image.invalid');
  const sides = [info.width, info.height];
  if (
    sides.some((side) => side < 1 || side > LIMITS.smallImageLongSide) ||
    Math.min(...sides) > LIMITS.smallImageSide
  ) {
    return tooLarge();
  }
  const limited = await withinRate(context.userId, SMALL_RATE_KIND);
  if (limited) return limited;
  const { BUCKET } = appEnv();
  const original = `${imagePrefix(siteId)}${name.data}`;
  if (!(await BUCKET.head(original))) return refuse(404, 'image.invalid');
  const target = `${smallImagePrefix(siteId)}${name.data}`;
  if (await BUCKET.head(target)) return Response.json({ key: name.data });
  const { objects } = await BUCKET.list({ prefix: smallImagePrefix(siteId), limit: LIST_LIMIT });
  const total = objects.reduce((sum, object) => sum + object.size, bytes.byteLength);
  if (
    objects.length >= LIMITS.imagesPerSite ||
    total > LIMITS.siteImageBytes / SMALL_SHARE_OF_SITE
  ) {
    return refuse(409, 'image.storage_full', {
      max: LIMITS.siteImageBytes / SMALL_SHARE_OF_SITE / MEGABYTE,
    });
  }
  const written = await BUCKET.put(target, bytes, {
    httpMetadata: { contentType: imageTypeOf(name.data), cacheControl: PRIVATE_IMAGE_CACHE },
    onlyIf: { etagDoesNotMatch: '*' },
  });
  if (!written) return Response.json({ key: name.data });
  await discardWhenGone([target], () => getSite(context, siteId));
  if (!(await BUCKET.head(original))) {
    await BUCKET.delete(target);
    return refuse(404, 'image.invalid');
  }
  return Response.json({ key: name.data }, { status: 201 });
}

export async function uploadFromRequest(
  request: Request,
  userId: string,
  rawSiteId: string | undefined,
  homes: ImageHomes = imageHomes(),
) {
  const siteId = siteIdOf(rawSiteId);
  if (!siteId) return refuse(404, 'site.not_found');
  const small = new URL(request.url).searchParams.get('small');
  const maxBytes = small === null ? LIMITS.imageBytes : LIMITS.smallImageBytes;
  if (declaredLength(request) > maxBytes) return tooLarge();
  try {
    const context = contextFor(userId);
    assertNotSuspended(await getSite(context, siteId));
    const bytes = await readBytes(request, maxBytes);
    if (!bytes) return tooLarge();
    return small === null
      ? await store(context, siteId, bytes, homes)
      : await storeSmall(context, siteId, small, bytes);
  } catch (error) {
    return answerDbError(error, UPLOAD_DB_ERRORS, 'image upload failed', siteId);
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
    logFailure('image read failed', error, siteId);
    return new Response(null, { status: 500, headers: { 'cache-control': 'no-store' } });
  }
}
