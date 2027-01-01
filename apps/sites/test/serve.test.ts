import { env } from 'cloudflare:workers';
import { SITE_CATALOG_KEYS, type Locale } from '@marea/i18n';
import { siteMessagesOf } from '@marea/i18n/site';
import { hostRedirect, LIMITS, siteSchema } from '@marea/schema';
import { assertCpuBudget, warmUpWorker } from '@marea/worker-kit/testing';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import example from '../../../packages/schema/examples/basic-site.json';
import { sitePage } from '../app/page/documents.ts';
import { jsonForScript } from '../app/page/html.ts';
import worker from '../workers/app.ts';
import { artOf, withMostArt } from '../../../packages/schema/examples/decorated-site.ts';
import { largeSite } from './large-site.ts';
import { expectShortDigests, stillStorage, styleHashOf, styleSourceOf } from './storage-kit.ts';

const { BUCKET, SITE_HOSTS } = env as unknown as { BUCKET: R2Bucket; SITE_HOSTS: KVNamespace };

warmUpWorker(worker);

afterEach(() => {
  vi.restoreAllMocks();
});

const MAX_ROOT_BYTES = (LIMITS.title + LIMITS.text) * '&amp;'.length + 4096;

const hostile = `</script><script>alert("x")</script>&'`;
const site = { ...example, meta: { ...example.meta, title: hostile, description: hostile } };

async function publish(slug: string, json: string | null = JSON.stringify(site)) {
  await SITE_HOSTS.put(`host:${slug}.plovatto.dev`, `id-${slug}`);
  if (json !== null) await BUCKET.put(`sites/id-${slug}/published.json`, json);
}

const request = (url: string, headers: Record<string, string> = {}, method = 'GET') =>
  worker.fetch(new Request(url, { headers, method }));

const visit = (slug: string, headers?: Record<string, string>) =>
  request(`https://${slug}.plovatto.dev/`, headers);

const textsOf = (html: string) =>
  JSON.parse(
    /<script type="application\/json" id="site-texts">(.*?)<\/script>/s.exec(html)?.[1] ?? 'null',
  ) as Record<string, Record<string, string>>;

const dataOf = (html: string) =>
  /<script type="application\/json" id="site-data">(.*?)<\/script>/s.exec(html)?.[1] ?? '';

describe('published site', () => {
  beforeAll(() => publish('loja'));

  it('answers with the head of the site and a translated noscript', async () => {
    const response = await visit('loja');
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(html).toContain(`<html lang="${example.i18n.main}">`);
    expect(html).toContain('property="og:url" content="https://loja.plovatto.dev/"');
    expect(html).toContain('<noscript>');
    expect(html).not.toContain('noindex');
  });

  it('keeps serving a site stored under a name that is now reserved for new sites', async () => {
    await publish('login');
    await publish('marea-x');
    await SITE_HOSTS.put('host:conta.plovatto.dev', hostRedirect('id-login', 'login'));

    for (const slug of ['login', 'marea-x']) {
      const response = await visit(slug);
      expect(response.status).toBe(200);
      expect(await response.text()).toContain(`https://${slug}.plovatto.dev/`);
    }
    const moved = await request('https://conta.plovatto.dev/', {});
    expect(moved.status).toBe(302);
    expect(moved.headers.get('location')).toBe('https://login.plovatto.dev/');
    expect((await visit('www')).status).toBe(404);
  });

  it('points to the animated background library without loading it', async () => {
    const html = await (await visit('loja')).text();
    const root = /<div id="root" data-mare="([^"]+)"[^>]*>/.exec(html)?.[1] ?? '';

    expect(root).toContain('mare');
    expect(html).not.toContain(`src="${root}"`);
    expect(html).not.toContain(`href="${root}"`);
  });

  it('sends the texts of the page language only', async () => {
    const html = await (await visit('loja')).text();
    const texts = textsOf(html);
    const catalogs = Object.keys(texts);

    expect(catalogs).toEqual(SITE_CATALOG_KEYS);
    expect(texts).toEqual(siteMessagesOf(example.i18n.main as Locale));
    expect(html).not.toContain(siteMessagesOf('ja').blocks['notice.accept']);
  });

  it('keeps hostile content as data and escapes the head', async () => {
    const html = await (await visit('loja')).text();
    const data = dataOf(html);

    expect(html).not.toContain('<script>alert');
    expect(html).toContain('<title>&lt;/script&gt;&lt;script&gt;alert(&quot;x&quot;)');
    expect(data).not.toContain('<');
    expect(data).toContain(String.raw`\u003c/script>`);
    expect(JSON.parse(data)).toEqual(site);
  });

  it('sends strict headers and a short cache', async () => {
    const response = await visit('loja');
    const policy = response.headers.get('content-security-policy') ?? '';

    expect(policy.split('; ')).toEqual(
      expect.arrayContaining([
        "default-src 'none'",
        "script-src 'self'",
        "font-src 'self'",
        "frame-ancestors 'none'",
      ]),
    );
    expect(policy).toMatch(/(?:^|; )style-src 'self' 'sha256-[A-Za-z0-9+/]{43}='(?:;|$)/u);
    expect(policy).not.toContain('unsafe-inline');
    expect(response.headers.has('x-mb-style-hash')).toBe(false);
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
    expect(response.headers.get('cache-control')).toBe('public, max-age=30');
    expect(response.headers.get('etag')).toMatch(/^"[0-9a-f]{64}"$/);
  });

  it.each([
    (etag: string) => etag,
    (etag: string) => `W/${etag}`,
    (etag: string) => `"other", ${etag}`,
  ])('answers 304 to a matching If-None-Match', async (header) => {
    const etag = (await visit('loja')).headers.get('etag') ?? '';

    const response = await visit('loja', { 'if-none-match': header(etag) });

    expect(response.status).toBe(304);
    expect(await response.text()).toBe('');
  });

  it('ties the placeholder style to the style-src hash on 200, 304 and HEAD', async () => {
    const response = await visit('loja');
    const html = await response.text();
    const hash = await styleHashOf(html);

    expect(hash).toBeDefined();
    expect(
      html.slice(html.indexOf('<div id="root"'), html.indexOf('id="site-data"')),
    ).not.toContain(' style="');
    expect(styleSourceOf(response)).toBe(`'self' ${String(hash)}`);

    const etag = response.headers.get('etag') ?? '';
    const unchanged = await visit('loja', { 'if-none-match': etag });
    const head = await request('https://loja.plovatto.dev/', {}, 'HEAD');

    expect(unchanged.status).toBe(304);
    expect(styleSourceOf(unchanged)).toBe(`'self' ${String(hash)}`);
    expect(styleSourceOf(head)).toBe(`'self' ${String(hash)}`);
  });

  it('adds no style source when there is no placeholder, and no internal header ever', async () => {
    const [hero, ...rest] = example.sections;
    await publish('semtexto', JSON.stringify({ ...example, sections: [...rest, hero] }));
    const page = await visit('semtexto');
    const missing = await visit('naoexiste');

    expect(await styleHashOf(await page.text())).toBeUndefined();
    expect(styleSourceOf(page)).toBe("'self'");
    expect(missing.status).toBe(404);
    expect(styleSourceOf(missing)).toBe("'self'");
    for (const answer of [page, missing]) {
      expect(answer.headers.has('x-mb-style-hash')).toBe(false);
    }
  });

  it('answers HEAD without a body and refuses other methods', async () => {
    const head = await request('https://loja.plovatto.dev/', {}, 'HEAD');
    const post = await request('https://loja.plovatto.dev/', {}, 'POST');

    expect(head.status).toBe(200);
    expect(await head.text()).toBe('');
    expect(post.status).toBe(405);
  });

  it('keeps serving the cached page for a moment after a republication', async () => {
    await publish('cache');
    const first = await (await visit('cache')).text();
    await publish('cache', JSON.stringify(example));

    expect(await (await visit('cache')).text()).toBe(first);
  });
});

describe('data escaping', () => {
  it.each([0x2028, 0x2029])('writes the separator %i as an escape', (code) => {
    const json = JSON.stringify({ text: String.fromCodePoint(code) });

    const escaped = jsonForScript(json);

    expect(escaped).not.toContain(String.fromCodePoint(code));
    expect(JSON.parse(escaped)).toEqual(JSON.parse(json));
  });
});

describe('unpublished site', () => {
  it('answers a translated 404 once the published copy is gone', async () => {
    await publish('retirado');
    await BUCKET.delete('sites/id-retirado/published.json');
    const response = await visit('retirado', { 'accept-language': 'en' });

    expect(response.status).toBe(404);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.text()).toContain('Site not found');
  });
});

describe('old address', () => {
  beforeAll(async () => {
    await publish('nova');
    await SITE_HOSTS.put('host:velha.plovatto.dev', hostRedirect('id-nova', 'nova'));
  });

  it('sends visitors of the old address to the new one for a short cache', async () => {
    const response = await visit('velha');

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('https://nova.plovatto.dev/');
    expect(response.headers.get('cache-control')).toBe('public, max-age=30');
    expect((await request('https://velha.plovatto.dev/', {}, 'HEAD')).status).toBe(302);
  });

  it('answers the redirect with one address read and no page work, within the CPU budget', async () => {
    const { hostReads, objectReads, objectHeads } = await stillStorage(
      { BUCKET, SITE_HOSTS },
      ['host:velha.plovatto.dev'],
      [],
    );

    expect((await visit('velha')).status).toBe(302);
    expect(hostReads).toHaveBeenCalledTimes(1);
    expect(objectReads).not.toHaveBeenCalled();
    expect(objectHeads).not.toHaveBeenCalled();
    await expect(assertCpuBudget(() => visit('velha'))).resolves.toBeUndefined();
  });

  it('keeps the redirect out of the page cache', async () => {
    await visit('velha');

    expect(await caches.default.match('https://velha.plovatto.dev/')).toBeUndefined();
  });

  it.each(['redirect:id-nova:evil.example.com', 'redirect:id-nova:admin', 'redirect:'])(
    'answers 404 to the broken redirect %j',
    async (value) => {
      await SITE_HOSTS.put('host:quebrada.plovatto.dev', value);

      expect((await visit('quebrada')).status).toBe(404);
    },
  );
});

describe('site admin address', () => {
  const STUDIO = 'https://marea-studio.plovatto.dev';

  beforeAll(async () => {
    await publish('painel');
    await publish('semsite', null);
    await SITE_HOSTS.put('host:antiga.plovatto.dev', hostRedirect('id-painel', 'painel'));
  });

  it.each(['/admin', '/admin/', '/admin?next=https://evil.example/', '/admin/?host=evil.example'])(
    'sends %s to the panel on the fixed studio origin',
    async (path) => {
      const response = await request(`https://painel.plovatto.dev${path}`);

      expect(response.status).toBe(302);
      expect(response.headers.get('location')).toBe(`${STUDIO}/admin/id-painel`);
      expect(response.headers.get('cache-control')).toBe('no-store');
    },
  );

  it('ignores the host header and forwarded headers when it picks the target', async () => {
    const response = await request('https://painel.plovatto.dev/admin', {
      host: 'evil.example',
      'x-forwarded-host': 'evil.example',
      origin: 'https://evil.example',
      referer: 'https://evil.example/',
    });

    expect(response.headers.get('location')).toBe(`${STUDIO}/admin/id-painel`);
  });

  it('answers HEAD and refuses other methods', async () => {
    expect((await request('https://painel.plovatto.dev/admin', {}, 'HEAD')).status).toBe(302);
    expect((await request('https://painel.plovatto.dev/admin', {}, 'POST')).status).toBe(405);
  });

  it('keeps the redirect out of the page cache and within the CPU budget', async () => {
    const { hostReads, objectReads, objectHeads } = await stillStorage(
      { BUCKET, SITE_HOSTS },
      ['host:painel.plovatto.dev'],
      ['sites/id-painel/published.json'],
    );

    expect((await request('https://painel.plovatto.dev/admin')).status).toBe(302);
    expect(hostReads).toHaveBeenCalledTimes(1);
    expect(objectReads).not.toHaveBeenCalled();
    expect(objectHeads).toHaveBeenCalledTimes(1);
    await expect(
      assertCpuBudget(() => request('https://painel.plovatto.dev/admin')),
    ).resolves.toBeUndefined();

    expect(await caches.default.match('https://painel.plovatto.dev/admin')).toBeUndefined();
  });

  it('sends an old address to the new address admin path', async () => {
    const response = await request('https://antiga.plovatto.dev/admin');

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('https://painel.plovatto.dev/admin');
  });

  it.each([
    'https://nada.plovatto.dev/admin',
    'https://semsite.plovatto.dev/admin',
    'https://app.plovatto.dev/admin',
    'https://plovatto.dev/admin',
    'https://painel.plovatto.dev/admin/extra',
    'https://painel.plovatto.dev/administrador',
  ])('answers 404 for %s', async (url) => {
    const response = await request(url);

    expect(response.status).toBe(404);
    expect(response.headers.get('location')).toBeNull();
  });
});

describe('missing site', () => {
  beforeAll(async () => {
    await publish('loja');
    await publish('rascunho', null);
    await publish('app');
  });

  it.each([
    'https://nada.plovatto.dev/',
    'https://rascunho.plovatto.dev/',
    'https://app.plovatto.dev/',
    'https://plovatto.dev/',
    'https://loja.localhost/',
    'https://loja.plovatto.dev/other',
  ])('answers a translated 404 for %s', async (url) => {
    const response = await request(url, { 'accept-language': 'fr-FR,fr;q=0.9' });
    const html = await response.text();

    expect(response.status).toBe(404);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(html).toContain('<html lang="fr">');
    expect(html).toContain('<meta name="robots" content="noindex">');
    expect(html).toContain('Site introuvable');
  });

  it.each([
    ['broken', '{'],
    ['empty', '{"schemaVersion":1}'],
    ['older', JSON.stringify({ ...example, schemaVersion: 0 })],
  ])('answers 500 to the %s content', async (name, json) => {
    const slug = `quebrado${name}`;
    await publish(slug, json);

    const response = await visit(slug, { 'accept-language': 'en' });

    expect(response.status).toBe(500);
    expect(await response.text()).toContain('The site could not be opened');
  });
});

describe('site published by a newer version', () => {
  it('answers unavailable, not an error, and asks to try again later', async () => {
    await publish('futuro', JSON.stringify({ ...example, schemaVersion: 7 }));

    const response = await visit('futuro', { 'accept-language': 'en' });

    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('retry-after')).toBe('300');
    expect(await response.text()).toContain('This site is being updated.');
  });

  it('says it in the language of the visitor', async () => {
    await publish('futuro-es', JSON.stringify({ ...example, schemaVersion: 7 }));

    const response = await visit('futuro-es', { 'accept-language': 'es' });

    expect(response.status).toBe(503);
    expect(await response.text()).toContain('Este sitio se está actualizando.');
  });
});

describe('site published before version 2', () => {
  it('still opens, as a version 1 document moved to the current one', async () => {
    await publish('antigo', JSON.stringify({ ...example, schemaVersion: 1 }));

    const response = await visit('antigo', { 'accept-language': 'en' });

    expect(response.status).toBe(200);
    const data = JSON.parse(dataOf(await response.text())) as { schemaVersion: number };
    expect(data.schemaVersion).toBe(example.schemaVersion);
  });
});

describe('font styles', () => {
  it('no longer answers a Worker route for the font stylesheet', async () => {
    await publish('fonte');

    const response = await request('https://fonte.plovatto.dev/_fonts.css?family=Inter');

    expect(response.headers.get('content-type') ?? '').not.toContain('text/css');
    expect((await (await visit('fonte')).text()).includes('/_fonts.css')).toBe(false);
  });
});

function watchValidation() {
  const spies = [vi.spyOn(siteSchema, 'safeParse'), vi.spyOn(siteSchema, 'parse')];
  return () => {
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
  };
}

function expectPageWithOneParseAndNoValidation(json: string) {
  const parse = vi.spyOn(JSON, 'parse');
  const expectNoValidation = watchValidation();

  expect(sitePage(json, 'loja.plovatto.dev')).toContain('site-data');
  expect(parse.mock.calls.filter(([text]) => text === json)).toHaveLength(1);
  expectNoValidation();
}

async function expectOneReadAndNoValidation(slug: string, stored: string) {
  const parse = vi.spyOn(JSON, 'parse');
  const expectNoValidation = watchValidation();
  const { objectReads, hostReads } = await stillStorage(
    { BUCKET, SITE_HOSTS },
    [`host:${slug}.plovatto.dev`],
    [`sites/id-${slug}/published.json`],
  );

  expect((await visit(slug)).status).toBe(200);
  expect(hostReads).toHaveBeenCalledTimes(1);
  expect(objectReads).toHaveBeenCalledTimes(1);
  expect(parse.mock.calls.filter(([text]) => text === stored)).toHaveLength(1);
  expectNoValidation();
}

describe('work per visit', () => {
  const stored = JSON.stringify(site);

  it('parses the stored site once and does not validate a current page in full', () => {
    const parse = vi.spyOn(JSON, 'parse');
    const expectNoValidation = watchValidation();

    expect(sitePage(stored, 'loja.plovatto.dev')).toContain('site-data');
    expect(parse.mock.calls.filter(([text]) => text === stored)).toHaveLength(1);
    expectNoValidation();
  });

  it('validates a page of an older version in full once, as before', () => {
    const older = JSON.stringify({ ...site, schemaVersion: 1 });
    const validate = vi.spyOn(siteSchema, 'safeParse');

    expect(sitePage(older, 'loja.plovatto.dev')).toContain('site-data');
    expect(validate).toHaveBeenCalledTimes(1);
  });

  it('reads the stored site once and does not validate it on a visit', async () => {
    await publish('contagem');
    await expectOneReadAndNoValidation('contagem', stored);
  });

  it('hashes only the short etag key and the short placeholder style, never the page', async () => {
    await publish('selo');
    const digest = vi.spyOn(crypto.subtle, 'digest');

    expect((await visit('selo')).status).toBe(200);

    expectShortDigests(digest, 2);
  });
});

describe('image domain', () => {
  const json = JSON.stringify(example);

  it('writes the image domain into the page only when one is configured', () => {
    const origin = 'https://img.plovatto.dev';

    expect(sitePage(json, 'loja.plovatto.dev')).not.toContain('data-images');
    expect(sitePage(json, 'loja.plovatto.dev', undefined, undefined, origin)).toContain(
      `data-images="${origin}"`,
    );
  });

  it('adds the image domain to the image sources of the page policy and nothing else', async () => {
    const response = await visit('loja');
    const directives = (response.headers.get('content-security-policy') ?? '').split('; ');

    expect(directives).toContain("img-src 'self' data: https://img.plovatto.dev");
    expect(directives).toContain("script-src 'self'");
    expect(directives).toContain("default-src 'none'");
  });
});

describe('CPU budget', () => {
  it('serves a site with the most decoration art with one parse and no validation', () => {
    const json = JSON.stringify(withMostArt(example));
    const art = artOf(withMostArt(example)).length;

    expect(art).toBeGreaterThan(60 * 1024);
    expect(art).toBeLessThanOrEqual(LIMITS.decorationBytesTotal);
    expectPageWithOneParseAndNoValidation(json);
  });

  it('renders the largest site with one parse and no validation', () => {
    const large = largeSite();
    const json = JSON.stringify(large);

    expect(json.length).toBeGreaterThan(200 * 1024);
    expect(json.match(/"kind":"texto"/gu)).toHaveLength(60);
    expect(sitePage(json, 'loja.plovatto.dev')).toContain('rel="preload" as="image"');
    expectPageWithOneParseAndNoValidation(json);
  });

  it('serves the largest site with the first paint text through the whole route', async () => {
    const stored = JSON.stringify(largeSite(false));
    await publish('grande', stored);
    await expectOneReadAndNoValidation('grande', stored);
    const html = await (await visit('grande')).text();

    expect(html.match(/<h1 class="mb-title">/gu)).toHaveLength(1);
    expect(
      html.slice(html.indexOf('<div id="root"'), html.indexOf('id="site-data"')).length,
    ).toBeLessThan(MAX_ROOT_BYTES);
  });
});

describe('hidden sections', () => {
  const SECRET = 'Secret next month prices';
  const withFaq = (hidden: boolean) => ({
    ...example,
    sections: example.sections.map((section) =>
      section.id === 'faq0000001'
        ? { ...section, hidden, content: { ...section.content, title: SECRET } }
        : section,
    ),
  });

  it('shows a section that is not hidden', async () => {
    await publish('visivel', JSON.stringify(withFaq(false)));

    expect(dataOf(await (await visit('visivel')).text())).toContain(SECRET);
  });

  it('keeps a hidden section out of the page, also in a copy published before this rule', async () => {
    await publish('oculta', JSON.stringify(withFaq(true)));

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const response = await visit('oculta');
      const html = await response.text();

      expect(response.status).toBe(200);
      expect(html).not.toContain(SECRET);
      expect(dataOf(html)).toContain('Planos');
    }
  });

  it('does not show it to another site that shares nothing with it', async () => {
    await publish('oculta2', JSON.stringify(withFaq(true)));
    await publish('outra', JSON.stringify(withFaq(false)));

    expect(await (await visit('oculta2')).text()).not.toContain(SECRET);
    expect(await (await visit('outra')).text()).toContain(SECRET);
  });
});

describe('hidden items', () => {
  const PLAN = 'Secret plan of next month';
  const withPlan = (hide: Record<string, boolean>, hidden = false) => ({
    ...example,
    sections: example.sections.map((section) =>
      section.id === 'pricing0001'
        ? {
            ...section,
            hidden,
            hide,
            offsets: { plan000001: { x: 4, y: 4 } },
            items: section.items.map((item, index) =>
              index === 0 ? { ...item, name: PLAN } : item,
            ),
          }
        : section,
    ),
  });

  it('shows the plans of a pricing section that hides nothing', async () => {
    await publish('planos1', JSON.stringify(withPlan({})));

    expect(await (await visit('planos1')).text()).toContain(PLAN);
  });

  it.each([
    ['hides only its plans', 'soplanos', { itens: true }, false],
    ['hides its plans and more', 'planosmais', { itens: true, titulo: true, botoes: true }, false],
    ['is hidden as a whole and its plans too', 'planostudo', { itens: true }, true],
  ])(
    'keeps the plans out of the page when a pricing section %s',
    async (_name, slug, hide, hidden) => {
      await publish(slug, JSON.stringify(withPlan(hide, hidden)));

      const html = await (await visit(slug)).text();

      expect(html).not.toContain(PLAN);
      expect(html).not.toContain('plan000001');
    },
  );

  it('keeps the plans when other parts are hidden but not the plans', async () => {
    await publish('planos2', JSON.stringify(withPlan({ titulo: true, botoes: true })));

    expect(await (await visit('planos2')).text()).toContain(PLAN);
  });

  it('keeps the stored copy whole', async () => {
    await publish('planos3', JSON.stringify(withPlan({ itens: true })));

    await visit('planos3');

    expect(await (await BUCKET.get('sites/id-planos3/published.json'))?.text()).toContain(PLAN);
  });

  it('reads the stored site once, without a full validation, while stripping the plans', async () => {
    const stored = JSON.stringify(withPlan({ itens: true }));
    await publish('planos4', stored);
    await expectOneReadAndNoValidation('planos4', stored);
  });
});

describe('hidden map', () => {
  const ADDRESS = 'Rua Secreta 1, Centro';
  const withMap = (hide: Record<string, boolean>) => ({
    ...example,
    apps: {
      location: {
        enabled: true,
        config: { sectionId: 'mapsection1', address: ADDRESS, hours: 'Secret hours', phone: '' },
      },
    },
    sections: example.sections.map((section) =>
      section.id === 'mapsection1' ? { ...section, hide } : section,
    ),
  });

  it('shows the place of a map that hides nothing', async () => {
    await publish('mapavisivel', JSON.stringify(withMap({})));

    expect(await (await visit('mapavisivel')).text()).toContain(ADDRESS);
  });

  it('keeps the place out of the page and the heading in when the map hides it', async () => {
    await publish('mapaoculto', JSON.stringify(withMap({ itens: true })));

    const html = await (await visit('mapaoculto')).text();

    expect(html).not.toContain(ADDRESS);
    expect(html).not.toContain('Secret hours');
    expect(html).toContain('Onde nos encontrar');
  });
});
