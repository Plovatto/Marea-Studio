import { env } from 'cloudflare:workers';
import { assertCpuBudget, warmUpWorker } from '@marea/worker-kit/testing';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { serveImage } from '../app/page/image.ts';
import worker from '../workers/app.ts';

warmUpWorker(worker);

const { BUCKET, SITE_HOSTS } = env as unknown as { BUCKET: R2Bucket; SITE_HOSTS: KVNamespace };

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

const fetchImage = (url: string, init: RequestInit = {}) => worker.fetch(new Request(url, init));

describe('published images', () => {
  beforeAll(async () => {
    await SITE_HOSTS.put('host:fotos.plovatto.dev', 'id-fotos');
    await SITE_HOSTS.put('host:outra.plovatto.dev', 'id-outra');
    await SITE_HOSTS.put('host:antiga.plovatto.dev', 'redirect:id-fotos:fotos');
    await BUCKET.put('sites/id-fotos/img/abcdefghij12.png', PNG, {
      httpMetadata: { contentType: 'text/html' },
    });
  });

  it('serves an image of the site with its type from the name and a long cache', async () => {
    const response = await fetchImage('https://fotos.plovatto.dev/_img/abcdefghij12.png');

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/png');
    expect(response.headers.get('cache-control')).toBe(
      'public, max-age=31536000, s-maxage=86400, immutable',
    );
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(PNG);
  });

  it('answers again from the edge cache without reading storage', async () => {
    const url = 'https://fotos.plovatto.dev/_img/abcdefghij12.png';
    await fetchImage(url);
    const read = vi.spyOn(BUCKET, 'get');

    const response = await fetchImage(url);

    expect(response.status).toBe(200);
    expect(read).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it('ignores an edge entry cached under the old key with the one year lifetime', async () => {
    const stale = new Response('stale', {
      headers: { 'cache-control': 'public, max-age=31536000, immutable' },
    });
    await caches.default.put('https://fotos.plovatto.dev/_img/abcdefghij12.png', stale);

    const response = await fetchImage('https://fotos.plovatto.dev/_img/abcdefghij12.png');

    expect(new Uint8Array(await response.arrayBuffer())).toEqual(PNG);
  });

  it('still serves the images of a site from its old address', async () => {
    const response = await fetchImage('https://antiga.plovatto.dev/_img/abcdefghij12.png');

    expect(response.status).toBe(200);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(PNG);
  });

  it('stops answering a cached image once the host key is gone and answers again when it returns', async () => {
    await SITE_HOSTS.put('host:suspensa.plovatto.dev', 'id-fotos');
    const url = 'https://suspensa.plovatto.dev/_img/abcdefghij12.png';
    expect((await fetchImage(url)).status).toBe(200);
    expect((await fetchImage(url)).status).toBe(200);

    await SITE_HOSTS.delete('host:suspensa.plovatto.dev');
    const gone = await fetchImage(url);
    expect(gone.status).toBe(404);
    expect(gone.headers.get('cache-control')).toBe('no-store');

    await SITE_HOSTS.put('host:suspensa.plovatto.dev', 'id-fotos');
    expect((await fetchImage(url)).status).toBe(200);
  });

  it('serves the images of a site whose address is a name reserved for new sites', async () => {
    await SITE_HOSTS.put('host:login.plovatto.dev', 'id-fotos');
    await SITE_HOSTS.put('host:marea-x.plovatto.dev', 'redirect:id-fotos:login');

    for (const host of ['login', 'marea-x']) {
      const response = await fetchImage(`https://${host}.plovatto.dev/_img/abcdefghij12.png`);
      expect(response.status).toBe(200);
    }
  });

  it('stops serving the images of a suspended site from its old address too', async () => {
    await SITE_HOSTS.put('host:atual.plovatto.dev', 'id-fotos');
    await SITE_HOSTS.put('host:velha.plovatto.dev', 'redirect:id-fotos:atual');
    const url = 'https://velha.plovatto.dev/_img/abcdefghij12.png';
    expect((await fetchImage(url)).status).toBe(200);

    await SITE_HOSTS.delete('host:atual.plovatto.dev');
    expect((await fetchImage(url)).status).toBe(404);

    await SITE_HOSTS.put('host:atual.plovatto.dev', 'id-fotos');
    expect((await fetchImage(url)).status).toBe(200);
  });

  it('refuses an old address whose new address now belongs to another site', async () => {
    await SITE_HOSTS.put('host:nova.plovatto.dev', 'id-outra');
    await SITE_HOSTS.put('host:velho.plovatto.dev', 'redirect:id-fotos:nova');

    expect((await fetchImage('https://velho.plovatto.dev/_img/abcdefghij12.png')).status).toBe(404);
  });

  it('serves the small copy when it exists and the original when it does not', async () => {
    const SMALL = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 9]);
    await BUCKET.put('sites/id-fotos/img-small/zyxwvutsrq12.png', SMALL);
    await BUCKET.put('sites/id-fotos/img/zyxwvutsrq12.png', PNG);

    const small = await fetchImage('https://fotos.plovatto.dev/_img/s/zyxwvutsrq12.png');
    const old = await fetchImage('https://fotos.plovatto.dev/_img/s/abcdefghij12.png');

    expect(small.status).toBe(200);
    expect(small.headers.get('content-type')).toBe('image/png');
    expect(new Uint8Array(await small.arrayBuffer())).toEqual(SMALL);
    expect(new Uint8Array(await old.arrayBuffer())).toEqual(PNG);
  });

  it('keeps the small and the full image apart in the edge cache', async () => {
    const SMALL = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 7]);
    await BUCKET.put('sites/id-fotos/img-small/qwertyuiop12.png', SMALL);
    await BUCKET.put('sites/id-fotos/img/qwertyuiop12.png', PNG);

    const full = await fetchImage('https://fotos.plovatto.dev/_img/qwertyuiop12.png');
    const small = await fetchImage('https://fotos.plovatto.dev/_img/s/qwertyuiop12.png');

    expect(new Uint8Array(await full.arrayBuffer())).toEqual(PNG);
    expect(new Uint8Array(await small.arrayBuffer())).toEqual(SMALL);
  });

  it.each([
    'https://outra.plovatto.dev/_img/s/abcdefghij12.png',
    'https://fotos.plovatto.dev/_img/s/abcdefghij99.png',
    'https://fotos.plovatto.dev/_img/s/..%2Fpublished.json',
    'https://fotos.plovatto.dev/_img/s/short.png',
  ])('answers 404 without a cache for the small copy at %s', async (url) => {
    const response = await fetchImage(url);

    expect(response.status).toBe(404);
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('answers 304 to a matching etag and no body to HEAD', async () => {
    const url = 'https://fotos.plovatto.dev/_img/abcdefghij12.png';
    const etag = (await fetchImage(url)).headers.get('etag') ?? '';

    const unchanged = await fetchImage(url, { headers: { 'if-none-match': etag } });
    const head = await fetchImage(url, { method: 'HEAD' });

    expect(unchanged.status).toBe(304);
    expect(head.status).toBe(200);
    expect(await head.text()).toBe('');
  });

  it.each([
    'https://outra.plovatto.dev/_img/abcdefghij12.png',
    'https://nada.plovatto.dev/_img/abcdefghij12.png',
    'https://fotos.plovatto.dev/_img/abcdefghij99.png',
    'https://fotos.plovatto.dev/_img/abcdefghij12.svg',
    'https://fotos.plovatto.dev/_img/ABCDEFGHIJ12.png',
    'https://fotos.plovatto.dev/_img/short.png',
    'https://fotos.plovatto.dev/_img/..%2Fpublished.json',
    'https://example.com/_img/abcdefghij12.png',
  ])('answers 404 without a cache for %s', async (url) => {
    const response = await fetchImage(url);

    expect(response.status).toBe(404);
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('refuses writes', async () => {
    const response = await fetchImage('https://fotos.plovatto.dev/_img/abcdefghij12.png', {
      method: 'POST',
    });

    expect(response.status).toBe(405);
  });

  it('stays inside the CPU budget without counting the storage wait', async () => {
    const object = await BUCKET.get('sites/id-fotos/img/abcdefghij12.png');
    vi.spyOn(SITE_HOSTS, 'get').mockResolvedValue('id-fotos' as never);
    vi.spyOn(BUCKET, 'get').mockImplementation(() => Promise.resolve(object));
    const request = new Request('https://fotos.plovatto.dev/_img/abcdefghij12.png', {
      headers: { 'if-none-match': object?.httpEtag ?? '' },
    });

    await expect(
      assertCpuBudget(() => serveImage(request, 'abcdefghij12.png')),
    ).resolves.toBeUndefined();
    vi.restoreAllMocks();
  });
});
