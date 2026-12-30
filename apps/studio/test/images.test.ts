import { env } from 'cloudflare:workers';
import { imageKeysIn, LIMITS } from '@marea/schema';
import { assertCpuBudget } from '@marea/worker-kit/testing';
import { describe, expect, it, vi } from 'vitest';
import worker from '../workers/app.ts';
import { MAX_JPEG_MARKERS, sniffImage } from '../app/sites/image-format.ts';
import { ORPHAN_AGE_MS, UPLOADS_PER_DAY, UPLOADS_PER_HOUR } from '../app/sites/images.server.ts';
import { defaultSite } from '../app/sites/default-site.ts';
import { jpeg, png, text, webpExtended, webpLossless, webpLossy } from './images.ts';
import {
  createOwnedSite as owner,
  DB,
  get,
  jsonErrorOf as errorOf,
  ORIGIN,
  postBody,
  signInByCode,
  withApp,
} from './setup.ts';
import { testimonialsWith } from './testimonials.ts';

withApp();

const { BUCKET } = env as unknown as { BUCKET: R2Bucket };

const upload = (id: string, cookie: string, body: BodyInit, type = 'image/png', origin?: string) =>
  postBody(`/editar/${id}/imagens`, cookie, body, origin, type);

const beforeNextPut = (act: () => Promise<unknown>) => {
  const spy = vi.spyOn(BUCKET, 'put').mockImplementation(async (...args) => {
    spy.mockRestore();
    await act();
    return BUCKET.put(...args);
  });
};

const deleteSites = () =>
  DB.batch(
    ['site_slugs', 'site_versions', 'site_drafts', 'sites'].map((table) =>
      DB.prepare(`delete from ${table}`),
    ),
  );

const KEY = /^sites\/[0-9a-f-]{36}\/img\/[a-z0-9]{24}\.(webp|png|jpg)$/;

const stored = async (id: string) =>
  (await BUCKET.list({ prefix: `sites/${id}/img/` })).objects.map((object) => object.key);

const keyOf = async (response: Response) => (await response.json<{ key: string }>()).key;

describe('reading image bytes', () => {
  it.each([
    ['png', png(640, 480)],
    ['jpg', jpeg(640, 480)],
    ['webp', webpLossless(640, 480)],
    ['webp', webpLossy(640, 480)],
    ['webp', webpExtended(640, 480)],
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
  it('stores the image under the site with an unguessable name and its real type', async () => {
    const { cookie, id } = await owner();

    const response = await upload(id, cookie, webpLossless(800, 600), 'image/png');

    expect(response.status).toBe(201);
    const key = await keyOf(response);
    expect(key).toMatch(KEY);
    expect(key.startsWith(`sites/${id}/img/`)).toBe(true);
    expect(key.endsWith('.webp')).toBe(true);
    const object = await BUCKET.head(key);
    expect(object?.httpMetadata?.contentType).toBe('image/webp');
  });

  it('gives a new name to each upload of the same file', async () => {
    const { cookie, id } = await owner();

    const first = await keyOf(await upload(id, cookie, png(10, 10)));
    const second = await keyOf(await upload(id, cookie, png(10, 10)));

    expect(first).not.toBe(second);
  });

  it.each([
    ['an SVG', text('<svg xmlns="http://www.w3.org/2000/svg"/>')],
    ['HTML', text('<!doctype html><title>x</title>')],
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

    expect(posted.status).toBe(404);
    expect(await errorOf(posted)).toBe('site.not_found');
    expect(read.status).toBe(404);
    expect(await stored(ana.id)).toEqual([key]);
  });

  it('refuses a request from another origin and a visitor without session', async () => {
    const { cookie, id } = await owner();

    expect((await upload(id, cookie, png(10, 10), 'image/png', 'https://evil.test')).status).toBe(
      403,
    );
    expect((await upload(id, '', png(10, 10))).status).toBe(302);
    expect(await stored(id)).toEqual([]);
  });

  it('shows the owner the image with its type and a private cache', async () => {
    const { cookie, id } = await owner();
    const bytes = jpeg(10, 10);
    const key = await keyOf(await upload(id, cookie, bytes));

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
    const key = await keyOf(await upload(id, cookie, jpeg(10, 10)));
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
    beforeNextPut(deleteSites);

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

  const smallKeys = async (id: string) =>
    (await BUCKET.list({ prefix: `sites/${id}/img-small/` })).objects.map((object) => object.key);

  it('stores it next to the original without spending the upload allowance', async () => {
    const { cookie, id } = await owner();
    const name = nameOf(await keyOf(await upload(id, cookie, png(1600, 900))));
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
    const name = nameOf(await keyOf(await upload(id, cookie, png(1600, 900))));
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
    const name = nameOf(await keyOf(await upload(id, cookie, png(1600, 900))));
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
    const name = nameOf(await keyOf(await upload(id, cookie, png(1600, 900))));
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
      names.push(nameOf(await keyOf(await upload(id, cookie, size))));
    }

    const landscape = await uploadSmall(id, cookie, names[0] ?? '', png(1472, side));
    const portrait = await uploadSmall(id, cookie, names[1] ?? '', png(side, 1472));
    const square = await uploadSmall(id, cookie, names[2] ?? '', png(side, side));

    expect([landscape.status, portrait.status, square.status]).toEqual([201, 201, 201]);
  });

  it('accepts a copy of 1920 px on the long side and refuses 1921', async () => {
    const { cookie, id } = await owner();
    const name = nameOf(await keyOf(await upload(id, cookie, png(1600, 900))));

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
    const name = nameOf(await keyOf(await upload(id, cookie, png(1600, 900))));
    beforeNextPut(() => interfere(id, name));

    const response = await uploadSmall(id, cookie, name, png(800, 450));

    expect(response.status).toBe(404);
    expect(await smallKeys(id)).toEqual([]);
  });

  it('keeps the first small copy when two requests race to write it', async () => {
    const { cookie, id } = await owner();
    const name = nameOf(await keyOf(await upload(id, cookie, png(1600, 900))));
    const first = png(800, 450);
    beforeNextPut(() => BUCKET.put(`sites/${id}/img-small/${name}`, first));

    const response = await uploadSmall(id, cookie, name, png(700, 400));

    expect(response.status).toBe(200);
    const kept = await BUCKET.get(`sites/${id}/img-small/${name}`);
    expect(new Uint8Array((await kept?.arrayBuffer()) ?? new ArrayBuffer(0))).toEqual(first);
  });

  it('refuses a copy in another format than the original', async () => {
    const { cookie, id } = await owner();
    const name = nameOf(await keyOf(await upload(id, cookie, png(1600, 900))));

    const response = await uploadSmall(id, cookie, name, jpeg(800, 450), 'image/jpeg');

    expect(response.status).toBe(415);
    expect(await smallKeys(id)).toEqual([]);
  });

  it('refuses bytes that are not an image and a body over the small limit', async () => {
    const { cookie, id } = await owner();
    const name = nameOf(await keyOf(await upload(id, cookie, png(1600, 900))));

    const notImage = await uploadSmall(id, cookie, name, text('hello'));
    const huge = await uploadSmall(id, cookie, name, new Uint8Array(LIMITS.smallImageBytes + 1));

    expect(notImage.status).toBe(415);
    expect(huge.status).toBe(413);
  });

  it('answers not found for another owner and writes nothing', async () => {
    const ana = await owner();
    const name = nameOf(await keyOf(await upload(ana.id, ana.cookie, png(1600, 900))));
    const bia = await signInByCode('bia@example.com');

    const response = await uploadSmall(ana.id, bia, name, png(800, 450));

    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe('site.not_found');
    expect(await smallKeys(ana.id)).toEqual([]);
  });

  it('refuses a copy when the small copies already fill their share', async () => {
    const { cookie, id } = await owner();
    const name = nameOf(await keyOf(await upload(id, cookie, png(1600, 900))));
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
