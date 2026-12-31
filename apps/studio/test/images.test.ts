import { env } from 'cloudflare:workers';
import { imageKeysIn, imagePrefix, LIMITS } from '@marea/schema';
import { assertCpuBudget } from '@marea/worker-kit/testing';
import { describe, expect, it, vi } from 'vitest';
import worker from '../workers/app.ts';
import { MAX_JPEG_MARKERS, sniffImage } from '../app/sites/image-format.ts';
import { PRIVATE_IMAGE_CACHE, type ImageHomes } from '../app/sites/image-homes.server.ts';
import {
  ORPHAN_AGE_MS,
  UPLOADS_PER_DAY,
  UPLOADS_PER_HOUR,
  uploadFromRequest,
} from '../app/sites/images.server.ts';
import { defaultSite } from '../app/sites/default-site.ts';
import {
  ascii,
  avif,
  jpeg,
  jpegSegment,
  png,
  pngChunk,
  text,
  webpExtended,
  webpLossless,
  webpLossy,
} from './images.ts';
import {
  createOwnedSite as owner,
  DB,
  get,
  jsonErrorOf as errorOf,
  ORIGIN,
  postBody,
  signInByCode,
  userId,
  withApp,
} from './setup.ts';
import { testimonialsWith } from './testimonials.ts';

withApp();

const { BUCKET, IMAGES } = env as unknown as { BUCKET: R2Bucket; IMAGES: R2Bucket };

const upload = (id: string, cookie: string, body: BodyInit, type = 'image/png', origin?: string) =>
  postBody(`/editar/${id}/imagens`, cookie, body, origin, type);

const beforeNextPut = (act: () => Promise<unknown>, bucket: R2Bucket = BUCKET) => {
  const spy = vi.spyOn(bucket, 'put').mockImplementation(async (...args) => {
    spy.mockRestore();
    await act();
    return bucket.put(...args);
  });
};

const deleteSites = () =>
  DB.batch(
    ['site_slugs', 'site_versions', 'site_drafts', 'sites'].map((table) =>
      DB.prepare(`delete from ${table}`),
    ),
  );

const KEY = /^sites\/[0-9a-f-]{36}\/pub\/[0-9a-f]{24}\.(webp|png|jpg|avif)$/;

const keysOf = async (bucket: R2Bucket, prefix: string) =>
  (await bucket.list({ prefix })).objects.map((object) => object.key);

const privateImages = (id: string) => keysOf(BUCKET, `sites/${id}/img/`);

const publicImages = (id: string) => keysOf(IMAGES, `sites/${id}/pub/`);

const stored = async (id: string) => [...(await privateImages(id)), ...(await publicImages(id))];

const legacyHomes: ImageHomes = (() => {
  const home = { bucket: BUCKET, prefix: imagePrefix, cacheControl: PRIVATE_IMAGE_CACHE };
  return { upload: home, all: [home] };
})();

const uploadPrivately = async (id: string, email: string, body: Uint8Array) =>
  uploadFromRequest(
    new Request('https://studio.test/upload', { method: 'POST', body: body.slice() }),
    await userId(email),
    id,
    legacyHomes,
  );

const sha256 = async (bytes: Uint8Array) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.slice())), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');

const keyOf = async (response: Response) => (await response.json<{ key: string }>()).key;

describe('reading image bytes', () => {
  it.each([
    ['png', png(640, 480)],
    ['jpg', jpeg(640, 480)],
    ['webp', webpLossless(640, 480)],
    ['webp', webpLossy(640, 480)],
    ['webp', webpExtended(640, 480)],
    ['avif', avif(640, 480)],
  ] as const)('reads %s and its size from the header', (format, bytes) => {
    expect(sniffImage(bytes)).toEqual({ format, width: 640, height: 480 });
  });

  it.each([
    ['an SVG', text('<svg xmlns="http://www.w3.org/2000/svg"><script>x()</script></svg>')],
    ['HTML', text('<!doctype html><script>x()</script>')],
    ['a GIF', text('GIF89a\u0001\u0000\u0001\u0000')],
    ['an empty file', new Uint8Array()],
    ['a cut PNG', png(10, 10).slice(0, 20)],
    ['a JPEG without a frame', jpeg(10, 10).slice(0, 20)],
    ['a RIFF that is not WebP', text('RIFF\u0000\u0000\u0000\u0000WAVEfmt ')],
  ])('refuses %s', (_name, bytes) => {
    expect(sniffImage(bytes)).toBeUndefined();
  });

  const withComments = (count: number, size = LIMITS.imageBytes) => {
    const frame = jpeg(9, 9).slice(2);
    const bytes = new Uint8Array(size);
    bytes.set([0xff, 0xd8]);
    let offset = 2;
    for (let index = 0; index < count && offset + 4 + frame.length <= size; index += 1) {
      bytes.set([0xff, 0xfe, 0, 2], offset);
      offset += 4;
    }
    bytes.set(frame, offset);
    return bytes;
  };

  it('reads a JPEG whose frame follows many small segments', () => {
    expect(sniffImage(withComments(MAX_JPEG_MARKERS - 2))).toEqual({
      format: 'jpg',
      width: 9,
      height: 9,
    });
    expect(sniffImage(withComments(MAX_JPEG_MARKERS - 1))).toBeUndefined();
  });

  it('gives up on a 1 MiB JPEG of tiny segments inside the CPU budget', async () => {
    const bytes = withComments(Number.POSITIVE_INFINITY);

    await expect(assertCpuBudget(() => sniffImage(bytes))).resolves.toBeUndefined();
    expect(sniffImage(bytes)).toBeUndefined();
  });
});

describe('uploading an image', () => {
  it('stores the image in the public bucket under the site, named by its content and its real type', async () => {
    const { cookie, id } = await owner();
    const bytes = webpLossless(800, 600);

    const response = await upload(id, cookie, bytes, 'image/png');

    expect(response.status).toBe(201);
    const key = await keyOf(response);
    expect(key).toMatch(KEY);
    expect(key).toBe(`sites/${id}/pub/${(await sha256(bytes)).slice(0, 24)}.webp`);
    const object = await IMAGES.head(key);
    expect(object?.httpMetadata?.contentType).toBe('image/webp');
    expect(object?.httpMetadata?.cacheControl).toBe('public, max-age=31536000, immutable');
    expect(await privateImages(id)).toEqual([]);
  });

  it('gives the same name to the same content and another name to other content', async () => {
    const { cookie, id } = await owner();

    const first = await keyOf(await upload(id, cookie, png(10, 10)));
    const second = await keyOf(await upload(id, cookie, png(10, 10)));
    const other = await keyOf(await upload(id, cookie, png(11, 10)));

    expect(second).toBe(first);
    expect(other).not.toBe(first);
    expect(await stored(id)).toHaveLength(2);
  });

  it('names an image by the same hash for another site, under that site only', async () => {
    const ana = await owner();
    const bia = await owner('bia@example.com', 'bia');

    const first = await keyOf(await upload(ana.id, ana.cookie, png(10, 10)));
    const second = await keyOf(await upload(bia.id, bia.cookie, png(10, 10)));

    expect(first.slice(first.lastIndexOf('/'))).toBe(second.slice(second.lastIndexOf('/')));
    expect(first.startsWith(`sites/${ana.id}/pub/`)).toBe(true);
    expect(second.startsWith(`sites/${bia.id}/pub/`)).toBe(true);
  });

  it('removes the location and the camera data before storing a JPEG, and cuts what follows it', async () => {
    const { cookie, id } = await owner();
    const gps = ascii('GPSLatitude -23.55 GPSLongitude -46.63');
    const dirty = new Uint8Array([
      ...jpeg(40, 30, jpegSegment(0xe1, [...ascii('Exif'), 0, 0, ...gps])),
      ...text('<script>steal()</script>'),
    ]);

    const response = await upload(id, cookie, dirty, 'image/jpeg');

    expect(response.status).toBe(201);
    const key = await keyOf(response);
    const object = await IMAGES.get(key);
    const saved = new Uint8Array((await object?.arrayBuffer()) ?? new ArrayBuffer(0));
    const saw = new TextDecoder('latin1').decode(saved);
    expect(saw).not.toContain('GPS');
    expect(saw).not.toContain('Exif');
    expect(saw).not.toContain('script');
    expect(sniffImage(saved)).toEqual({ format: 'jpg', width: 40, height: 30 });
    expect(key).toBe(`sites/${id}/pub/${(await sha256(saved)).slice(0, 24)}.jpg`);
  });

  it('removes the text chunks of a PNG and refuses a PNG without its end', async () => {
    const { cookie, id } = await owner();
    const marked = png(10, 10, pngChunk('tEXt', ascii('Comment GPS')));

    const response = await upload(id, cookie, marked);

    const saved = await IMAGES.get(await keyOf(response));
    expect(new TextDecoder('latin1').decode(await saved?.arrayBuffer())).not.toContain('GPS');
    const cut = await upload(id, cookie, png(10, 10).slice(0, -8));
    expect(cut.status).toBe(415);
    expect(await errorOf(cut)).toBe('image.invalid');
  });

  it('accepts an AVIF image and refuses one that carries an EXIF item', async () => {
    const { cookie, id } = await owner();

    const accepted = await upload(id, cookie, avif(64, 48), 'image/avif');
    const marked = await upload(id, cookie, avif(64, 48, { itemType: 'Exif' }), 'image/avif');

    expect(accepted.status).toBe(201);
    const key = await keyOf(accepted);
    expect(key.endsWith('.avif')).toBe(true);
    expect((await IMAGES.head(key))?.httpMetadata?.contentType).toBe('image/avif');
    expect(marked.status).toBe(415);
    expect(await stored(id)).toHaveLength(1);
  });

  it('keeps writing to the private bucket when the public one is not configured', async () => {
    const { id } = await owner();

    const response = await uploadPrivately(id, 'ana@example.com', jpeg(10, 10));

    expect(response.status).toBe(201);
    const key = await keyOf(response);
    expect(key).toMatch(/^sites\/[0-9a-f-]{36}\/img\/[0-9a-f]{24}\.jpg$/);
    expect((await BUCKET.head(key))?.httpMetadata?.cacheControl).toBe(PRIVATE_IMAGE_CACHE);
    expect(await publicImages(id)).toEqual([]);
  });

  it.each([
    ['an SVG', text('<svg xmlns="http://www.w3.org/2000/svg"/>')],
    ['HTML', text('<!doctype html><title>x</title>')],
    ['an SVG that starts like a PNG name', text('<svg><image href="x.png"/></svg>')],
    ['a GIF', text('GIF89a\u0001\u0000\u0001\u0000')],
    ['an empty body', new Uint8Array()],
  ])('refuses %s whatever the declared type', async (_name, body) => {
    const { cookie, id } = await owner();

    const response = await upload(id, cookie, body, 'image/png');

    expect(response.status).toBe(415);
    expect(await errorOf(response)).toBe('image.invalid');
    expect(await stored(id)).toEqual([]);
  });

  it('accepts the largest size and refuses one pixel or one byte more', async () => {
    const { cookie, id } = await owner();
    const side = LIMITS.imageSide;
    const padded = new Uint8Array(LIMITS.imageBytes);
    padded.set(png(10, 10));

    expect((await upload(id, cookie, png(side, side))).status).toBe(201);
    expect((await upload(id, cookie, padded)).status).toBe(201);
    for (const body of [
      png(side + 1, 10),
      jpeg(10, side + 1),
      webpExtended(side + 1, 1),
      png(0, 10),
      new Uint8Array(LIMITS.imageBytes + 1),
    ]) {
      const response = await upload(id, cookie, body);
      expect(response.status).toBe(413);
      expect(await errorOf(response)).toBe('image.too_large');
    }
    expect(await stored(id)).toHaveLength(2);
  });

  it('answers not found for another owner and keeps its images private', async () => {
    const ana = await owner();
    const key = await keyOf(await upload(ana.id, ana.cookie, png(10, 10)));
    const file = key.slice(key.lastIndexOf('/') + 1);
    const bia = await signInByCode('bia@example.com');

    const posted = await upload(ana.id, bia, png(10, 10));
    const read = await get(`/editar/${ana.id}/imagens/${file}`, bia);
    const legacy = await keyOf(await uploadPrivately(ana.id, 'ana@example.com', jpeg(10, 10)));
    const legacyRead = await get(
      `/editar/${ana.id}/imagens/${legacy.slice(legacy.lastIndexOf('/') + 1)}`,
      bia,
    );

    expect(posted.status).toBe(404);
    expect(await errorOf(posted)).toBe('site.not_found');
    expect(read.status).toBe(404);
    expect(legacyRead.status).toBe(404);
    expect(await stored(ana.id)).toEqual([legacy, key]);
  });

  it('refuses a request from another origin and a visitor without session', async () => {
    const { cookie, id } = await owner();

    expect((await upload(id, cookie, png(10, 10), 'image/png', 'https://evil.test')).status).toBe(
      403,
    );
    expect((await upload(id, '', png(10, 10))).status).toBe(302);
    expect(await stored(id)).toEqual([]);
  });

  it('shows the owner an image of the private bucket with its type and a private cache', async () => {
    const { cookie, id } = await owner();
    const bytes = jpeg(10, 10);
    const key = await keyOf(await uploadPrivately(id, 'ana@example.com', bytes));

    const response = await get(
      `/editar/${id}/imagens/${key.slice(key.lastIndexOf('/') + 1)}`,
      cookie,
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/jpeg');
    expect(response.headers.get('cache-control')).toBe('private, no-cache');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
  });

  it('answers 304 to the owner when the image did not change', async () => {
    const { cookie, id } = await owner();
    const key = await keyOf(await uploadPrivately(id, 'ana@example.com', jpeg(10, 10)));
    const path = `/editar/${id}/imagens/${key.slice(key.lastIndexOf('/') + 1)}`;
    const etag = (await get(path, cookie)).headers.get('etag') ?? '';

    const response = await worker.fetch(
      new Request(`${ORIGIN}${path}`, { headers: { cookie, 'if-none-match': etag } }),
    );

    expect(etag).not.toBe('');
    expect(response.status).toBe(304);
    expect(response.headers.get('cache-control')).toBe('private, no-cache');
  });

  it.each(['abc.png', 'ABCDEFGHIJKL.png', 'abcdefghijkl.svg', 'abcdefghijkl.png'])(
    'answers not found for the image name %s',
    async (file) => {
      const { cookie, id } = await owner();

      expect((await get(`/editar/${id}/imagens/${file}`, cookie)).status).toBe(404);
    },
  );
});

describe('image limits', () => {
  const ownerOf = async (id: string) =>
    (
      await DB.prepare('select owner_user_id as owner from sites where id = ?')
        .bind(id)
        .first<{ owner: string }>()
    )?.owner ?? '';

  const spend = (key: string, count: number) =>
    DB.prepare('insert into auth_limits (key, count, expires_at) values (?, ?, ?)')
      .bind(key, count, Date.now() + 60 * 60 * 1000)
      .run();

  it('limits uploads per hour and per day for the account', async () => {
    const { cookie, id } = await owner();
    const user = await ownerOf(id);
    await spend(`image:${user}`, UPLOADS_PER_HOUR);

    const hourly = await upload(id, cookie, png(10, 10));

    expect(hourly.status).toBe(429);
    expect(await errorOf(hourly)).toBe('request.rate_limited');

    await DB.prepare('delete from auth_limits').run();
    await spend(`image:${user}:day:${new Date().toISOString().slice(0, 10)}`, UPLOADS_PER_DAY);

    const daily = await upload(id, cookie, png(10, 10));

    expect(daily.status).toBe(429);
    expect(await daily.json()).toEqual({ error: 'image.daily_limit', params: { max: 100 } });
    expect(await stored(id)).toEqual([]);
  });

  function uploadADayLater(id: string, cookie: string) {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + ORPHAN_AGE_MS + 60_000);
    return upload(id, cookie, png(10, 10));
  }

  it('removes the small copy of an image it frees', async () => {
    const { cookie, id } = await owner();
    const old = `sites/${id}/img/abcdefghijkl.png`;
    const small = `sites/${id}/img-small/abcdefghijkl.png`;
    await BUCKET.put(old, png(1, 1));
    await BUCKET.put(small, png(1, 1));
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + ORPHAN_AGE_MS + 60_000);
    await fill(id);

    const response = await upload(id, cookie, png(10, 10));

    expect(response.status).toBe(201);
    expect(await BUCKET.head(old)).toBeNull();
    expect(await BUCKET.head(small)).toBeNull();
  });

  async function fill(id: string) {
    const keys = Array.from(
      { length: LIMITS.imagesPerSite },
      (_, index) => `sites/${id}/img/${String(index).padStart(12, 'a')}.png`,
    );
    await Promise.all(keys.map((key) => BUCKET.put(key, png(1, 1))));
    return keys;
  }

  it('counts only accepted uploads against the hourly allowance', async () => {
    const { cookie, id } = await owner();
    await spend(`image:${await ownerOf(id)}`, UPLOADS_PER_HOUR - 1);

    expect((await upload(id, cookie, text('<svg/>'))).status).toBe(415);
    expect((await upload(id, cookie, png(LIMITS.imageSide + 1, 1))).status).toBe(413);
    expect((await upload(id, cookie, png(10, 10))).status).toBe(201);
    expect((await upload(id, cookie, png(10, 10))).status).toBe(429);
  });

  it('refuses a new image when the stored bytes would pass the site cap', async () => {
    const { cookie, id } = await owner();
    await BUCKET.put(`sites/${id}/img/bigbigbigbig.png`, new Uint8Array(LIMITS.siteImageBytes));

    const response = await upload(id, cookie, png(10, 10));

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'image.storage_full', params: { max: 20 } });
  });

  it('refuses a new image when the site is full of recent images', async () => {
    const { cookie, id } = await owner();
    await fill(id);

    const response = await upload(id, cookie, png(10, 10));

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'image.limit_reached', params: { max: 40 } });
    expect(await stored(id)).toHaveLength(LIMITS.imagesPerSite);
  });

  it('frees old images that the draft and the published page no longer use, keeping a testimonial photo', async () => {
    const { cookie, id } = await owner();
    const [inDraft = '', inPublished = '', inTestimonial = ''] = await fill(id);
    const site = defaultSite('Loja', 'en');
    const logo = (imageKey: string) => ({
      ...site,
      nav: { ...site.nav, logo: { type: 'imagem', imageKey, size: 'm', font: 'titulos' } },
    });
    await postBody(
      `/editar/${id}/rascunho`,
      cookie,
      JSON.stringify({
        rev: 1,
        site: { ...logo(inDraft), sections: [...site.sections, testimonialsWith(inTestimonial)] },
      }),
    );
    await BUCKET.put(`sites/${id}/published.json`, JSON.stringify(logo(inPublished)));

    const response = await uploadADayLater(id, cookie);

    expect(response.status).toBe(201);
    const left = await stored(id);
    expect(left).toHaveLength(4);
    expect(left).toEqual(
      expect.arrayContaining([inDraft, inPublished, inTestimonial, await keyOf(response)]),
    );
  });

  it('still frees images when the published copy cannot be read', async () => {
    const { cookie, id } = await owner();
    await fill(id);
    await BUCKET.put(`sites/${id}/published.json`, '{ not json');

    const response = await uploadADayLater(id, cookie);

    expect(response.status).toBe(201);
    expect(await stored(id)).toEqual([await keyOf(response)]);
  });

  it('finds the referenced keys of two large documents inside the CPU budget', async () => {
    const entry = (index: number) =>
      `{"text":"${'x'.repeat(100)}","imageKey":"sites/0190a1b2-0000-7000-8000-000000000000/img/${String(index).padStart(12, 'a')}.webp"}`;
    const document = `[${Array.from({ length: 1400 }, (_, index) => entry(index)).join(',')}]`;
    expect(document.length).toBeGreaterThan(LIMITS.siteBytes);

    await expect(
      assertCpuBudget(() => [imageKeysIn(document), imageKeysIn(document)]),
    ).resolves.toBeUndefined();
    expect(imageKeysIn(document)).toHaveLength(1400);
  });

  it('removes the stored image when the site is deleted during the upload', async () => {
    const { cookie, id } = await owner();
    beforeNextPut(deleteSites, IMAGES);

    const response = await upload(id, cookie, png(10, 10));

    expect(response.status).toBe(404);
    expect(await stored(id)).toEqual([]);
  });
});

describe('uploading the small copy of an image', () => {
  const uploadSmall = (
    id: string,
    cookie: string,
    name: string,
    body: BodyInit,
    type = 'image/png',
  ) => postBody(`/editar/${id}/imagens?small=${name}`, cookie, body, undefined, type);

  const nameOf = (key: string) => key.slice(key.lastIndexOf('/') + 1);

  const privateName = async (id: string, body: Uint8Array) =>
    nameOf(await keyOf(await uploadPrivately(id, 'ana@example.com', body)));

  const smallKeys = async (id: string) =>
    (await BUCKET.list({ prefix: `sites/${id}/img-small/` })).objects.map((object) => object.key);

  it('stores it next to the original without spending the upload allowance', async () => {
    const { cookie, id } = await owner();
    const name = await privateName(id, png(1600, 900));
    const user =
      (
        await DB.prepare('select owner_user_id as owner from sites where id = ?')
          .bind(id)
          .first<{ owner: string }>()
      )?.owner ?? '';

    const response = await uploadSmall(id, cookie, name, png(828, 466));

    expect(response.status).toBe(201);
    expect(await smallKeys(id)).toEqual([`sites/${id}/img-small/${name}`]);
    expect(await stored(id)).toHaveLength(1);
    const counted = async (kind: string) =>
      (
        await DB.prepare('select count from auth_limits where key = ?')
          .bind(`${kind}:${user}`)
          .first<{ count: number }>()
      )?.count;
    expect(await counted('image')).toBe(1);
    expect(await counted('image-small')).toBe(1);
  });

  it('limits small copies per hour apart from the upload allowance', async () => {
    const { cookie, id } = await owner();
    const name = await privateName(id, png(1600, 900));
    const head = vi.spyOn(BUCKET, 'head');
    const statuses: number[] = [];
    for (let attempt = 0; attempt <= UPLOADS_PER_HOUR; attempt += 1) {
      statuses.push((await uploadSmall(id, cookie, name, png(800, 450))).status);
    }
    head.mockClear();

    const blocked = await uploadSmall(id, cookie, name, png(800, 450));

    expect(statuses.filter((status) => status === 429)).toHaveLength(1);
    expect(blocked.status).toBe(429);
    expect(await errorOf(blocked)).toBe('request.rate_limited');
    expect(head).not.toHaveBeenCalled();
    head.mockRestore();
    expect((await upload(id, cookie, png(10, 10))).status).toBe(201);
  });

  it('answers again without writing when the small copy exists', async () => {
    const { cookie, id } = await owner();
    const name = await privateName(id, png(1600, 900));
    await uploadSmall(id, cookie, name, png(828, 466));
    const write = vi.spyOn(BUCKET, 'put');

    const again = await uploadSmall(id, cookie, name, png(800, 450));

    expect(again.status).toBe(200);
    expect(write).not.toHaveBeenCalled();
    write.mockRestore();
  });

  it('refuses a copy of an image the site does not have', async () => {
    const { cookie, id } = await owner();

    const response = await uploadSmall(id, cookie, 'abcdefghijkl.png', png(100, 100));

    expect(response.status).toBe(404);
    expect(await smallKeys(id)).toEqual([]);
  });

  it('refuses a name that is not an uploaded image', async () => {
    const { cookie, id } = await owner();

    for (const name of ['..%2Fpublished.json', 'x.png', encodeURIComponent('../a.png')]) {
      const response = await uploadSmall(id, cookie, name, png(100, 100));
      expect(response.status).toBe(404);
    }
    expect(await smallKeys(id)).toEqual([]);
  });

  it('refuses a copy whose shortest side is over the small side by one pixel', async () => {
    const { cookie, id } = await owner();
    const name = await privateName(id, png(1600, 900));
    const side = LIMITS.smallImageSide;

    const square = await uploadSmall(id, cookie, name, png(side + 1, side + 1));
    const landscape = await uploadSmall(id, cookie, name, png(1600, side + 1));
    const portrait = await uploadSmall(id, cookie, name, png(side + 1, 1600));

    expect([square.status, landscape.status, portrait.status]).toEqual([413, 413, 413]);
    expect(await smallKeys(id)).toEqual([]);
  });

  it('accepts a landscape, a portrait and a square copy on the shortest side limit', async () => {
    const { cookie, id } = await owner();
    const side = LIMITS.smallImageSide;
    const names = [] as string[];
    for (const size of [png(1600, 900), png(900, 1600), png(900, 900)]) {
      names.push(await privateName(id, size));
    }

    const landscape = await uploadSmall(id, cookie, names[0] ?? '', png(1472, side));
    const portrait = await uploadSmall(id, cookie, names[1] ?? '', png(side, 1472));
    const square = await uploadSmall(id, cookie, names[2] ?? '', png(side, side));

    expect([landscape.status, portrait.status, square.status]).toEqual([201, 201, 201]);
  });

  it('accepts a copy of 1920 px on the long side and refuses 1921', async () => {
    const { cookie, id } = await owner();
    const name = await privateName(id, png(1600, 900));

    const edge = await uploadSmall(id, cookie, name, png(LIMITS.smallImageLongSide, 100));
    const over = await uploadSmall(id, cookie, name, png(100, LIMITS.smallImageLongSide + 1));

    expect(edge.status).toBe(201);
    expect(over.status).toBe(413);
  });

  it.each([
    ['the site is deleted', () => deleteSites()],
    [
      'the original is freed',
      (id: string, name: string) => BUCKET.delete(`sites/${id}/img/${name}`),
    ],
  ])('removes the small copy when %s during the write', async (_case, interfere) => {
    const { cookie, id } = await owner();
    const name = await privateName(id, png(1600, 900));
    beforeNextPut(() => interfere(id, name));

    const response = await uploadSmall(id, cookie, name, png(800, 450));

    expect(response.status).toBe(404);
    expect(await smallKeys(id)).toEqual([]);
  });

  it('keeps the first small copy when two requests race to write it', async () => {
    const { cookie, id } = await owner();
    const name = await privateName(id, png(1600, 900));
    const first = png(800, 450);
    beforeNextPut(() => BUCKET.put(`sites/${id}/img-small/${name}`, first));

    const response = await uploadSmall(id, cookie, name, png(700, 400));

    expect(response.status).toBe(200);
    const kept = await BUCKET.get(`sites/${id}/img-small/${name}`);
    expect(new Uint8Array((await kept?.arrayBuffer()) ?? new ArrayBuffer(0))).toEqual(first);
  });

  it('refuses a copy in another format than the original', async () => {
    const { cookie, id } = await owner();
    const name = await privateName(id, png(1600, 900));

    const response = await uploadSmall(id, cookie, name, jpeg(800, 450), 'image/jpeg');

    expect(response.status).toBe(415);
    expect(await smallKeys(id)).toEqual([]);
  });

  it('refuses bytes that are not an image and a body over the small limit', async () => {
    const { cookie, id } = await owner();
    const name = await privateName(id, png(1600, 900));

    const notImage = await uploadSmall(id, cookie, name, text('hello'));
    const huge = await uploadSmall(id, cookie, name, new Uint8Array(LIMITS.smallImageBytes + 1));

    expect(notImage.status).toBe(415);
    expect(huge.status).toBe(413);
  });

  it('answers not found for another owner and writes nothing', async () => {
    const ana = await owner();
    const name = await privateName(ana.id, png(1600, 900));
    const bia = await signInByCode('bia@example.com');

    const response = await uploadSmall(ana.id, bia, name, png(800, 450));

    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe('site.not_found');
    expect(await smallKeys(ana.id)).toEqual([]);
  });

  it('refuses a copy when the small copies already fill their share', async () => {
    const { cookie, id } = await owner();
    const name = await privateName(id, png(1600, 900));
    await Promise.all(
      Array.from({ length: LIMITS.imagesPerSite }, (_, index) =>
        BUCKET.put(`sites/${id}/img-small/${String(index).padStart(12, 'b')}.png`, png(1, 1)),
      ),
    );

    const response = await uploadSmall(id, cookie, name, png(800, 450));

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: 'image.storage_full',
      params: { max: LIMITS.siteImageBytes / 4 / (1024 * 1024) },
    });
  });
});
