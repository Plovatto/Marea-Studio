import { env } from 'cloudflare:workers';
import { hostRedirect } from '@marea/schema';
import { assertCpuBudget, warmUpWorker } from '@marea/worker-kit/testing';
import { describe, expect, it } from 'vitest';
import example from '../../../packages/schema/examples/basic-site.json';
import { translatedPage } from '../app/page/documents.ts';
import { robotsTxt, sitemapXml } from '../app/page/seo.ts';
import worker from '../workers/app.ts';

warmUpWorker(worker);

const { BUCKET, SITE_HOSTS } = env as unknown as { BUCKET: R2Bucket; SITE_HOSTS: KVNamespace };

const hostile = `"><script>alert('x')</script>&`;
const IMAGE = 'abcdefghij.jpg';

const siteWith = (meta: Record<string, unknown>) => ({
  ...example,
  meta: { ...example.meta, ...meta },
});

interface Setup {
  site?: unknown;
  metadata?: Record<string, string>;
  pages?: Record<string, unknown>;
}

async function publish(slug: string, setup: Setup = {}) {
  await SITE_HOSTS.put(`host:${slug}.plovatto.dev`, `id-${slug}`);
  await BUCKET.put(`sites/id-${slug}/published.json`, JSON.stringify(setup.site ?? example), {
    customMetadata: setup.metadata ?? {},
  });
  for (const [language, page] of Object.entries(setup.pages ?? {})) {
    await BUCKET.put(`sites/id-${slug}/published/${language}.json`, JSON.stringify(page));
  }
}

const at = (slug: string, path: string, init?: RequestInit) =>
  worker.fetch(new Request(`https://${slug}.plovatto.dev${path}`, init));

const languagePage = (language: string, meta: Record<string, unknown> = {}) => ({
  ...example,
  i18n: { ...example.i18n, main: language, enabled: [language], overrides: {} },
  meta: { ...example.meta, title: `Title ${language}`, description: `About ${language}`, ...meta },
  apps: {},
});

const MULTILINGUAL = { public: 'en,es', offline: 'fr', main: 'pt-BR', switcher: 'top' };

const hreflangs = (xml: string) =>
  [...xml.matchAll(/hreflang="([^"]+)" href="([^"]+)"/g)].map((match) => [match[1], match[2]]);

const locations = (xml: string) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

describe('share tags in the head', () => {
  it('writes the title, description and share image with absolute addresses', async () => {
    await publish('compartilha', {
      site: siteWith({
        title: 'Loja da Ana',
        description: 'Bolos e doces',
        ogImage: `sites/id-compartilha/img/${IMAGE}`,
      }),
    });
    const html = await (await at('compartilha', '/')).text();

    expect(html).toContain('<title>Loja da Ana</title>');
    expect(html).toContain('<meta name="description" content="Bolos e doces">');
    expect(html).toContain('<meta property="og:title" content="Loja da Ana">');
    expect(html).toContain('<meta property="og:description" content="Bolos e doces">');
    expect(html).toContain(
      `<meta property="og:image" content="https://compartilha.plovatto.dev/_img/${IMAGE}">`,
    );
    expect(html).toContain('<meta property="og:url" content="https://compartilha.plovatto.dev/">');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image">');
    expect(html).toContain('<meta name="twitter:title" content="Loja da Ana">');
    expect(html).toContain('<meta name="twitter:description" content="Bolos e doces">');
    expect(html).toContain(
      `<meta name="twitter:image" content="https://compartilha.plovatto.dev/_img/${IMAGE}">`,
    );
    expect(html).toContain('<link rel="canonical" href="https://compartilha.plovatto.dev/">');
    expect(html).not.toContain('noindex');
  });

  it('points the share image of a public upload at the image domain and tells the page where it is', async () => {
    const key = `sites/id-publica/pub/${IMAGE}`;
    await publish('publica', { site: siteWith({ ogImage: key }) });

    const response = await at('publica', '/');
    const html = await response.text();

    expect(html).toContain(`<meta property="og:image" content="https://img.plovatto.dev/${key}">`);
    expect(html).toContain(`<meta name="twitter:image" content="https://img.plovatto.dev/${key}">`);
    expect(html).not.toContain('/_img/');
    expect(html).toContain('data-images="https://img.plovatto.dev"');
    expect(response.headers.get('content-security-policy')).toContain(
      "img-src 'self' data: https://img.plovatto.dev",
    );
  });

  it('keeps the old image route for a share image uploaded before the image domain', async () => {
    await publish('antiga', { site: siteWith({ ogImage: `sites/id-antiga/img/${IMAGE}` }) });

    const html = await (await at('antiga', '/')).text();

    expect(html).toContain(`https://antiga.plovatto.dev/_img/${IMAGE}`);
    expect(html).not.toContain('content="https://img.plovatto.dev');
  });

  it('uses a plain summary card and no image tags without a share image', async () => {
    await publish('semimagem', { site: siteWith({ title: 'Sem imagem', description: 'Texto' }) });
    const html = await (await at('semimagem', '/')).text();

    expect(html).toContain('<meta name="twitter:card" content="summary">');
    expect(html).not.toContain('og:image');
    expect(html).not.toContain('twitter:image');
  });

  it('writes no description tags for an empty description', async () => {
    await publish('vazio', { site: siteWith({ title: 'Vazio', description: '' }) });
    const html = await (await at('vazio', '/')).text();

    expect(html).not.toContain('name="description"');
    expect(html).not.toContain('og:description');
    expect(html).not.toContain('twitter:description');
    expect(html).toContain('og:title');
  });

  it('escapes hostile text in every tag', async () => {
    await publish('hostil', { site: siteWith({ title: hostile, description: hostile }) });
    const html = await (await at('hostil', '/')).text();
    const head = html.slice(0, html.indexOf('<body>'));

    expect(head).not.toContain('<script>alert');
    expect(head).toContain('&quot;&gt;&lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt;&amp;');
    expect(head.match(/content="&quot;&gt;&lt;script&gt;/g)?.length).toBe(5);
  });

  it('keeps accents, emoji and right to left text intact', async () => {
    await publish('unicode', {
      site: siteWith({ title: 'Café 😀 مرحبا', description: 'こんにちは' }),
    });
    const html = await (await at('unicode', '/')).text();

    expect(html).toContain('<title>Café 😀 مرحبا</title>');
    expect(html).toContain('<meta property="og:description" content="こんにちは">');
  });

  it('asks search engines to skip a noindex site and still lets it be shared', async () => {
    await publish('escondido', { site: siteWith({ noindex: true }) });
    const html = await (await at('escondido', '/')).text();

    expect(html).toContain('<meta name="robots" content="noindex">');
    expect(html).toContain('og:title');
  });

  it('writes the language of the page in the html element', async () => {
    await publish('idioma', {
      site: { ...example, i18n: { ...example.i18n, main: 'en', enabled: ['en'], overrides: {} } },
    });

    expect(await (await at('idioma', '/')).text()).toContain('<html lang="en">');
  });
});

describe('translated pages', () => {
  it('writes the title, language, canonical and alternates of the language page', async () => {
    await publish('traduzido', {
      metadata: MULTILINGUAL,
      pages: {
        en: languagePage('en', { ogImage: `sites/id-traduzido/img/${IMAGE}` }),
        es: languagePage('es'),
      },
    });
    const html = await (await at('traduzido', '/en/')).text();

    expect(html).toContain('<html lang="en">');
    expect(html).toContain('<title>Title en</title>');
    expect(html).toContain('<meta property="og:description" content="About en">');
    expect(html).toContain('<link rel="canonical" href="https://traduzido.plovatto.dev/en/">');
    expect(html).toContain('<meta property="og:url" content="https://traduzido.plovatto.dev/en/">');
    expect(html).toContain(`https://traduzido.plovatto.dev/_img/${IMAGE}`);
    expect(hreflangs(html)).toEqual([
      ['pt-BR', 'https://traduzido.plovatto.dev/'],
      ['en', 'https://traduzido.plovatto.dev/en/'],
      ['es', 'https://traduzido.plovatto.dev/es/'],
      ['x-default', 'https://traduzido.plovatto.dev/'],
    ]);
  });

  it('keeps noindex on the translated pages of a noindex site', async () => {
    await publish('traduzidooculto', {
      site: siteWith({ noindex: true }),
      metadata: { ...MULTILINGUAL, noindex: '1' },
      pages: {
        en: languagePage('en', { noindex: true }),
        es: languagePage('es', { noindex: true }),
      },
    });

    expect(await (await at('traduzidooculto', '/en/')).text()).toContain(
      '<meta name="robots" content="noindex">',
    );
  });

  const headOfPage = (meta: Record<string, unknown>) => {
    const html = translatedPage(JSON.stringify(languagePage('en', meta)), 'a.plovatto.dev', {
      main: 'pt-BR',
      position: 'top',
      public: ['en'],
    });
    return html.slice(0, html.indexOf('<body>'));
  };

  it('ignores a share image that is not an uploaded image key', () => {
    const head = headOfPage({ ogImage: 'https://evil.example/a.png' });

    expect(head).not.toContain('og:image');
    expect(head).not.toContain('evil.example');
    expect(head).toContain('<meta name="twitter:card" content="summary">');
  });

  it('does not take noindex from a value that is not true', () => {
    expect(headOfPage({ noindex: 'true' })).not.toContain('noindex');
  });
});

describe('sitemap.xml', () => {
  it('lists the one page of a site without translations', async () => {
    await publish('simples');
    const response = await at('simples', '/sitemap.xml');
    const xml = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('application/xml; charset=utf-8');
    expect(response.headers.get('cache-control')).toBe('public, max-age=30');
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(locations(xml)).toEqual(['https://simples.plovatto.dev/']);
    expect(xml).toMatch(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
    expect(xml).not.toContain('xhtml:link');
  });

  it('lists the original and every public language with alternates', async () => {
    await publish('mapa', {
      metadata: MULTILINGUAL,
      pages: { en: languagePage('en'), es: languagePage('es') },
    });
    const xml = await (await at('mapa', '/sitemap.xml')).text();

    expect(locations(xml)).toEqual([
      'https://mapa.plovatto.dev/',
      'https://mapa.plovatto.dev/en/',
      'https://mapa.plovatto.dev/es/',
    ]);
    expect(xml).not.toContain('/fr/');
    expect(hreflangs(xml).slice(0, 4)).toEqual([
      ['pt-BR', 'https://mapa.plovatto.dev/'],
      ['en', 'https://mapa.plovatto.dev/en/'],
      ['es', 'https://mapa.plovatto.dev/es/'],
      ['x-default', 'https://mapa.plovatto.dev/'],
    ]);
    expect(hreflangs(xml)).toHaveLength(12);
  });

  it('lists only its own site', async () => {
    await publish('sitea');
    await publish('siteb');

    expect(locations(await (await at('sitea', '/sitemap.xml')).text())).toEqual([
      'https://sitea.plovatto.dev/',
    ]);
    expect(locations(await (await at('siteb', '/sitemap.xml')).text())).toEqual([
      'https://siteb.plovatto.dev/',
    ]);
  });

  it('answers 404 for a noindex site', async () => {
    await publish('sitemapoculto', {
      site: siteWith({ noindex: true }),
      metadata: { noindex: '1' },
    });
    const response = await at('sitemapoculto', '/sitemap.xml');

    expect(response.status).toBe(404);
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('answers 404 for a site that is not published and for an unknown address', async () => {
    await SITE_HOSTS.put('host:rascunho.plovatto.dev', 'id-rascunho');

    expect((await at('rascunho', '/sitemap.xml')).status).toBe(404);
    expect((await at('desconhecido', '/sitemap.xml')).status).toBe(404);
    expect((await worker.fetch(new Request('https://example.com/sitemap.xml'))).status).toBe(404);
  });

  it('stops listing a site once it is unpublished', async () => {
    await publish('saiu');
    expect((await at('saiu', '/sitemap.xml')).status).toBe(200);

    await caches.default.delete('https://saiu.plovatto.dev/sitemap.xml');
    await BUCKET.delete('sites/id-saiu/published.json');

    expect((await at('saiu', '/sitemap.xml')).status).toBe(404);
  });

  it('sends an old address to the new one', async () => {
    await publish('novo');
    await SITE_HOSTS.put('host:velho.plovatto.dev', hostRedirect('id-novo', 'novo'));
    const response = await at('velho', '/sitemap.xml');

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('https://novo.plovatto.dev/sitemap.xml');
  });

  it('answers HEAD without a body, 304 to a matching ETag and 405 to a POST', async () => {
    await publish('etag');
    const first = await at('etag', '/sitemap.xml');
    const etag = first.headers.get('etag') ?? '';

    expect(etag).toMatch(/^"[0-9a-f]{64}"$/);
    const head = await at('etag', '/sitemap.xml', { method: 'HEAD' });
    expect(head.status).toBe(200);
    expect(await head.text()).toBe('');
    const match = await at('etag', '/sitemap.xml', { headers: { 'if-none-match': etag } });
    expect(match.status).toBe(304);
    expect((await at('etag', '/sitemap.xml', { method: 'POST' })).status).toBe(405);
  });

  it('answers only the exact path', async () => {
    await publish('exato');

    expect((await at('exato', '/sitemap.xml/')).status).toBe(404);
    expect((await at('exato', '/sitemap.xml/x')).status).toBe(404);
    expect((await at('exato', '/Sitemap.xml')).status).toBe(404);
    expect((await at('exato', '/sitemap.xml.gz')).status).toBe(404);
  });

  it('answers within the CPU budget, even with every language', async () => {
    await publish('barato', {
      metadata: { public: 'en,es,fr,de,it,nl,pl,tr,ja,ko,zh-Hans', main: 'pt-BR', switcher: 'top' },
    });

    await expect(assertCpuBudget(() => at('barato', '/sitemap.xml'))).resolves.toBeUndefined();
  });
});

describe('robots.txt', () => {
  it('allows crawling, keeps the panel out and points to the sitemap', async () => {
    await publish('robo');
    const response = await at('robo', '/robots.txt');
    const text = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(response.headers.get('cache-control')).toBe('public, max-age=30');
    expect(text).toBe(
      'User-agent: *\nDisallow: /admin\nSitemap: https://robo.plovatto.dev/sitemap.xml\n',
    );
  });

  it('leaves the sitemap out for a noindex site', async () => {
    await publish('roboculto', { site: siteWith({ noindex: true }), metadata: { noindex: '1' } });
    const text = await (await at('roboculto', '/robots.txt')).text();

    expect(text).toBe('User-agent: *\nDisallow: /admin\n');
    expect(text).not.toContain('Sitemap');
  });

  it('answers 404 for a site that is not published, an unknown address and other paths', async () => {
    await publish('robo2');

    expect((await at('desconhecido', '/robots.txt')).status).toBe(404);
    expect((await at('robo2', '/robots.txt/')).status).toBe(404);
    expect((await at('robo2', '/robots.txt/x')).status).toBe(404);
    expect((await at('robo2', '/robots.txt', { method: 'POST' })).status).toBe(405);
  });

  it('sends an old address to the new one', async () => {
    await publish('robonovo');
    await SITE_HOSTS.put('host:roboantigo.plovatto.dev', hostRedirect('id-robonovo', 'robonovo'));
    const response = await at('roboantigo', '/robots.txt');

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('https://robonovo.plovatto.dev/robots.txt');
  });

  it('answers within the CPU budget', async () => {
    await publish('robobarato');

    await expect(assertCpuBudget(() => at('robobarato', '/robots.txt'))).resolves.toBeUndefined();
  });
});

describe('builders', () => {
  it('escapes the address in the sitemap and robots text', () => {
    const xml = sitemapXml('a&b.plovatto.dev', undefined, new Date('2026-12-26T10:00:00Z'));

    expect(xml).toContain('<loc>https://a&amp;b.plovatto.dev/</loc>');
    expect(xml).toContain('<lastmod>2026-12-26</lastmod>');
    expect(robotsTxt('a.plovatto.dev', true)).toContain(
      'Sitemap: https://a.plovatto.dev/sitemap.xml',
    );
  });
});
