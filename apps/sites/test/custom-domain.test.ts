import { env } from 'cloudflare:workers';
import { assertCpuBudget } from '@marea/worker-kit/testing';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import example from '../../../packages/schema/examples/basic-site.json';
import worker from '../workers/app.ts';

const { BUCKET, SITE_HOSTS } = env as unknown as { BUCKET: R2Bucket; SITE_HOSTS: KVNamespace };

const IMAGE = new Uint8Array([7, 7, 7, 7]);

const request = (url: string, method = 'GET') => worker.fetch(new Request(url, { method }));

beforeAll(async () => {
  await SITE_HOSTS.put('host:www.minhaloja.com.br', 'id-propria');
  await SITE_HOSTS.put('host:xn--bcher-kva.de', 'id-propria');
  await SITE_HOSTS.put('host:www.vazia.com.br', 'id-vazia');
  await BUCKET.put('sites/id-propria/published.json', JSON.stringify(example));
  await BUCKET.put('sites/id-propria/img/abcdefghij12.png', IMAGE);
});

describe('a site on a domain the customer owns', () => {
  it('serves the published page with the domain as its own address', async () => {
    const response = await request('https://www.minhaloja.com.br/');
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain('property="og:url" content="https://www.minhaloja.com.br/"');
  });

  it('serves the page of an international domain by its punycode name', async () => {
    expect((await request('https://xn--bcher-kva.de/')).status).toBe(200);
  });

  it('serves the images of the site', async () => {
    const response = await request('https://www.minhaloja.com.br/_img/abcdefghij12.png');

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/png');
  });

  it('sends the panel path to the panel of the same site', async () => {
    const response = await request('https://www.minhaloja.com.br/admin');

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toMatch(/\/admin\/id-propria$/);
  });

  it('stays within the CPU budget', async () => {
    await expect(
      assertCpuBudget(() => request('https://www.minhaloja.com.br/')),
    ).resolves.toBeUndefined();
  });

  it('answers 404 for a mapped domain whose site is not published', async () => {
    expect((await request('https://www.vazia.com.br/')).status).toBe(404);
  });

  it.each([
    'https://www.semmapa.com.br/',
    'https://minhaloja.com.br/',
    'https://evil.www.minhaloja.com.br/',
    'https://www.minhaloja.com.br.evil.test/',
    'https://WWW.MINHALOJA.COM.BR.evil.test/',
  ])('answers 404 for %s, which is not mapped', async (url) => {
    expect((await request(url)).status).toBe(404);
  });

  it.each(['https://127.0.0.1/', 'https://plovatto.dev/', 'https://sites.plovatto.dev/'])(
    'answers 404 for %s without looking the host up as a custom domain',
    async (url) => {
      const lookup = vi.spyOn(SITE_HOSTS, 'get');

      expect((await request(url)).status).toBe(404);
      expect(lookup).not.toHaveBeenCalledWith('host:127.0.0.1', expect.anything());
      expect(lookup).not.toHaveBeenCalledWith('host:plovatto.dev', expect.anything());
      lookup.mockRestore();
    },
  );
});

describe('search engine files on a domain the customer owns', () => {
  it('writes the sitemap and the robots file with the request host, never the free address', async () => {
    const sitemap = await request('https://www.minhaloja.com.br/sitemap.xml');
    const robots = await request('https://www.minhaloja.com.br/robots.txt');

    expect(sitemap.status).toBe(200);
    expect(await sitemap.text()).toContain('<loc>https://www.minhaloja.com.br/</loc>');
    expect(robots.status).toBe(200);
    expect(await robots.text()).toContain('Sitemap: https://www.minhaloja.com.br/sitemap.xml');
  });

  it('declares the canonical address of the page as the request host', async () => {
    const html = await (await request('https://www.minhaloja.com.br/')).text();

    expect(html).toContain('<link rel="canonical" href="https://www.minhaloja.com.br/">');
    expect(html).toContain('<meta property="og:url" content="https://www.minhaloja.com.br/">');
  });

  it('answers 404 for the files of an unmapped domain', async () => {
    expect((await request('https://www.semmapa.com.br/sitemap.xml')).status).toBe(404);
    expect((await request('https://www.semmapa.com.br/robots.txt')).status).toBe(404);
  });
});
