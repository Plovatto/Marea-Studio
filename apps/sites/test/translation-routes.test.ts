import { env } from 'cloudflare:workers';
import { siteMessagesOf } from '@marea/i18n/site';
import { hostRedirect } from '@marea/schema';
import { assertCpuBudget, warmUpWorker } from '@marea/worker-kit/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import example from '../../../packages/schema/examples/basic-site.json';
import { translatedPage } from '../app/page/documents.ts';
import worker from '../workers/app.ts';
import { largeSite } from './large-site.ts';
import { stillStorage, styleHashOf, styleSourceOf } from './storage-kit.ts';

const { BUCKET, SITE_HOSTS } = env as unknown as { BUCKET: R2Bucket; SITE_HOSTS: KVNamespace };

const BROWSER = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36';

const hostile = `</script><script>alert("x")</script>&'`;

const pageOf = (language: string, title = `Title ${language}`) => ({
  ...example,
  i18n: { ...example.i18n, main: language, enabled: [language], overrides: {} },
  meta: { title, description: `About ${language}` },
  apps: {},
});

interface Setup {
  public?: string;
  offline?: string;
  switcher?: string;
  main?: string;
  pages?: string[];
  title?: string;
}

async function publish(slug: string, setup: Setup = {}) {
  const listed = setup.public ?? 'en,es';
  await SITE_HOSTS.put(`host:${slug}.plovatto.dev`, `id-${slug}`);
  await BUCKET.put(`sites/id-${slug}/published.json`, JSON.stringify(example), {
    customMetadata: {
      public: listed,
      offline: setup.offline ?? '',
      main: setup.main ?? 'pt-BR',
      switcher: setup.switcher ?? 'top',
    },
  });
  for (const language of setup.pages ?? listed.split(',')) {
    await BUCKET.put(
      `sites/id-${slug}/published/${language}.json`,
      JSON.stringify(pageOf(language, setup.title)),
    );
  }
}

warmUpWorker(worker);

afterEach(() => {
  vi.restoreAllMocks();
});

const request = (url: string, headers: Record<string, string> = {}, method = 'GET') =>
  worker.fetch(new Request(url, { headers, method }));

const at = (slug: string, path: string, headers: Record<string, string> = {}, method = 'GET') =>
  request(`https://${slug}.plovatto.dev${path}`, { 'user-agent': BROWSER, ...headers }, method);

const viewOf = (html: string) =>
  JSON.parse(
    /<script type="application\/json" id="site-languages">(.*?)<\/script>/s.exec(html)?.[1] ??
      'null',
  ) as { position: string; label: string; current: string; items: Record<string, string>[] };

const alternates = (html: string) =>
  [...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map((match) => [
    match[1],
    match[2],
  ]);

describe('original page of a translated site', () => {
  it('declares the canonical, every public language and x-default', async () => {
    await publish('loja');
    const response = await at('loja', '/');
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(html).toContain(`<html lang="${example.i18n.main}">`);
    expect(html).toContain('<link rel="canonical" href="https://loja.plovatto.dev/">');
    expect(alternates(html)).toEqual([
      ['pt-BR', 'https://loja.plovatto.dev/'],
      ['en', 'https://loja.plovatto.dev/en/'],
      ['es', 'https://loja.plovatto.dev/es/'],
      ['x-default', 'https://loja.plovatto.dev/'],
    ]);
    expect(html).toContain('property="og:url" content="https://loja.plovatto.dev/"');
  });

  it('hands the switcher its links, names, position and label in the page language', async () => {
    await publish('barra', { switcher: 'footer', public: 'en,zh-Hans' });

    const view = viewOf(await (await at('barra', '/')).text());

    expect(view).toEqual({
      position: 'footer',
      label: 'Idioma',
      current: 'pt-BR',
      items: [
        { language: 'pt-BR', name: 'Português (Brasil)', href: '/' },
        { language: 'en', name: 'English', href: '/en/' },
        { language: 'zh-Hans', name: '简体中文', href: '/zh-hans/' },
      ],
    });
  });

  it('varies on the language headers only when there is something to choose', async () => {
    await publish('varia');
    await publish('simples', { public: '', pages: [] });

    const many = await at('varia', '/');
    const none = await at('simples', '/');

    expect(many.headers.get('vary')).toBe('Accept-Language, Cookie');
    expect(many.headers.get('x-mb-languages')).toBeNull();
    expect(none.headers.get('vary')).toBeNull();
    expect(none.headers.get('x-mb-languages')).toBeNull();
    const html = await none.text();
    expect(html).not.toContain('hreflang');
    expect(html).not.toContain('site-languages');
    expect(html).toContain('<link rel="canonical" href="https://simples.plovatto.dev/">');
  });

  it.each([
    ['nomain', { main: '' }],
    ['badmain', { main: 'xx' }],
    ['onlyunknown', { public: 'xx,EN,' }],
    ['onlymain', { public: 'pt-BR' }],
  ])('treats the metadata of %s as a plain site', async (slug, setup) => {
    await publish(slug, { pages: [], ...setup });

    const response = await at(slug, '/', { 'accept-language': 'es' });

    expect(response.status).toBe(200);
    expect(response.headers.get('vary')).toBeNull();
    expect(await response.text()).not.toContain('hreflang');
  });
});

describe('translated page', () => {
  it('hashes the placeholder style of a language page into style-src', async () => {
    await publish('idiomaestilo');
    const response = await at('idiomaestilo', '/es/');
    const hash = await styleHashOf(await response.text());

    expect(hash).toBeDefined();
    expect(styleSourceOf(response)).toBe(`'self' ${String(hash)}`);
    expect(response.headers.has('x-mb-style-hash')).toBe(false);
  });

  it('serves the language with its own lang, canonical, alternates and switcher', async () => {
    await publish('idioma');
    const response = await at('idioma', '/es/');
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(response.headers.get('cache-control')).toBe('public, max-age=30');
    expect(response.headers.get('vary')).toBeNull();
    expect(html).toContain('<html lang="es">');
    expect(html).toContain('<title>Title es</title>');
    expect(html).toContain('<link rel="canonical" href="https://idioma.plovatto.dev/es/">');
    expect(html).toContain('property="og:url" content="https://idioma.plovatto.dev/es/"');
    expect(alternates(html)).toEqual([
      ['pt-BR', 'https://idioma.plovatto.dev/'],
      ['en', 'https://idioma.plovatto.dev/en/'],
      ['es', 'https://idioma.plovatto.dev/es/'],
      ['x-default', 'https://idioma.plovatto.dev/'],
    ]);
    expect(viewOf(html)).toMatchObject({ current: 'es', label: 'Idioma', position: 'top' });
    expect(html).toContain('<noscript>');
  });

  it('keeps a hidden section out of the language page', async () => {
    const secret = 'Secreto del mes que viene';
    await publish('ocultaes');
    await BUCKET.put(
      'sites/id-ocultaes/published/es.json',
      JSON.stringify({
        ...pageOf('es'),
        sections: example.sections.map((section) =>
          section.id === 'faq0000001'
            ? { ...section, hidden: true, content: { ...section.content, title: secret } }
            : section,
        ),
      }),
    );

    const html = await (await at('ocultaes', '/es/')).text();

    expect(html).toContain('<html lang="es">');
    expect(html).not.toContain(secret);
  });

  it('keeps hidden plans out of the language page', async () => {
    const secret = 'Plan secreto del mes que viene';
    await publish('planesocultos');
    await BUCKET.put(
      'sites/id-planesocultos/published/es.json',
      JSON.stringify({
        ...pageOf('es'),
        sections: example.sections.map((section) =>
          section.id === 'pricing0001'
            ? {
                ...section,
                hide: { itens: true },
                items: section.items.map((item) => ({ ...item, name: secret })),
              }
            : section,
        ),
      }),
    );

    const html = await (await at('planesocultos', '/es/')).text();

    expect(html).toContain('<html lang="es">');
    expect(html).not.toContain(secret);
  });

  it('serves the languages in lowercase and keeps mixed case out', async () => {
    await publish('minusc', { public: 'pt-BR,zh-Hans', main: 'en' });

    const portuguese = await at('minusc', '/pt-br/');
    const chinese = await at('minusc', '/zh-hans/');

    expect(await portuguese.text()).toContain('<html lang="pt-BR">');
    expect(await chinese.text()).toContain('<html lang="zh-Hans">');
    expect((await at('minusc', '/pt-BR/')).status).toBe(404);
    expect((await at('minusc', '/ZH-HANS/')).status).toBe(404);
  });

  it('sends the texts of the translated language, not the main one', async () => {
    await publish('textos');

    const html = await (await at('textos', '/es/')).text();
    const texts = /id="site-texts">(.*?)<\/script>/s.exec(html)?.[1] ?? '';

    expect(JSON.parse(texts)).toEqual(siteMessagesOf('es'));
    expect(texts).not.toContain(siteMessagesOf('en').blocks['notice.accept']);
  });

  it('renders translated text as data, never as markup', async () => {
    await publish('xss', { title: hostile });

    const html = await (await at('xss', '/es/')).text();
    const data = /id="site-data">(.*?)<\/script>/s.exec(html)?.[1] ?? '';

    expect(html).not.toContain('<script>alert');
    expect(html).toContain('<title>&lt;/script&gt;&lt;script&gt;alert(&quot;x&quot;)');
    expect(data).not.toContain('<');
    expect((JSON.parse(data) as { meta: { title: string } }).meta.title).toBe(hostile);
  });

  it('keeps the strict headers', async () => {
    await publish('seguro');

    const response = await at('seguro', '/en/');
    const policy = response.headers.get('content-security-policy') ?? '';

    expect(policy.split('; ')).toEqual(
      expect.arrayContaining(["default-src 'none'", "script-src 'self'", "frame-ancestors 'none'"]),
    );
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('etag')).toMatch(/^"[0-9a-f]{64}"$/);
  });

  it('answers HEAD and a matching If-None-Match', async () => {
    await publish('cabeca');
    const etag = (await at('cabeca', '/es/')).headers.get('etag') ?? '';

    const head = await at('cabeca', '/es/', {}, 'HEAD');
    const same = await at('cabeca', '/es/', { 'if-none-match': etag });
    const post = await at('cabeca', '/es/', {}, 'POST');

    expect(head.status).toBe(200);
    expect(await head.text()).toBe('');
    expect(same.status).toBe(304);
    expect(post.status).toBe(405);
  });

  it('follows an old address to the same language page', async () => {
    await publish('nova');
    await SITE_HOSTS.put('host:velha.plovatto.dev', hostRedirect('id-nova', 'nova'));

    const response = await at('velha', '/es/');

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('https://nova.plovatto.dev/es/');
  });
});

describe('translated page of another schema version', () => {
  it('still serves a page published as version 1', async () => {
    await publish('antigo');
    await BUCKET.put(
      'sites/id-antigo/published/es.json',
      JSON.stringify({ ...pageOf('es'), schemaVersion: 1 }),
    );

    const response = await at('antigo', '/es/');

    expect(response.status).toBe(200);
    expect(await response.text()).toContain('<html lang="es">');
  });

  it('answers unavailable for a page published by a newer version', async () => {
    await publish('futuro');
    await BUCKET.put(
      'sites/id-futuro/published/es.json',
      JSON.stringify({ ...pageOf('es'), schemaVersion: 7 }),
    );

    const response = await at('futuro', '/es/', { 'accept-language': 'en' });

    expect(response.status).toBe(503);
    expect(response.headers.get('retry-after')).toBe('300');
  });

  it('keeps an unreadable version as an error', async () => {
    await publish('quebrado');
    await BUCKET.put(
      'sites/id-quebrado/published/es.json',
      JSON.stringify({ ...pageOf('es'), schemaVersion: 0 }),
    );

    expect((await at('quebrado', '/es/')).status).toBe(500);
  });
});

describe('language that is not public', () => {
  it.each([
    ['offline', { public: 'en', offline: 'es' }, '/es/'],
    ['never configured', { public: 'en' }, '/ja/'],
    ['the main language', { public: 'en' }, '/pt-br/'],
    ['without the app', { public: '', pages: [] }, '/es/'],
  ])('sends a language that is %s to the original', async (name, setup, path) => {
    const slug = `fora${String(name.length)}`;
    await publish(slug, setup);

    const response = await at(slug, path);

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('/');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect((await at(slug, path, {}, 'HEAD')).status).toBe(302);
  });

  it('sends a language to the original while its object is missing', async () => {
    await publish('faltando', { public: 'en,es', pages: ['en'] });

    expect((await at('faltando', '/es/')).status).toBe(302);
    expect((await at('faltando', '/en/')).status).toBe(200);
  });

  it('never serves a language object of another site', async () => {
    await publish('dona', { title: 'Private owner title' });
    await publish('outra', { pages: [] });

    const response = await at('outra', '/es/');

    expect(response.status).toBe(302);
    expect(await response.text()).not.toContain('Private owner title');
  });
});

describe('paths that are not languages', () => {
  it.each(['/zz/', '/es/extra', '/es//', '//', '/ES/', '/xx-yy/', '/constructor/'])(
    'answers 404 to %s',
    async (path) => {
      await publish('caminhos');

      const response = await at('caminhos', path);

      expect(response.status).toBe(404);
      expect(await response.text()).toContain('<meta name="robots" content="noindex">');
    },
  );

  it('sends a language without the slash to its page, with the query', async () => {
    await publish('sembarra');

    const response = await at('sembarra', '/es?x=1');

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('/es/?x=1');
    expect((await at('sembarra', '/ES')).status).toBe(404);
  });

  it('answers 404 for a language of an unpublished or unknown site', async () => {
    await SITE_HOSTS.put('host:rascunho.plovatto.dev', 'id-rascunho');

    expect((await at('rascunho', '/es/')).status).toBe(404);
    expect((await at('nada', '/es/')).status).toBe(404);
  });
});

describe('first visit to the root', () => {
  const choose = async (headers: Record<string, string>, slug = 'detecta') => {
    await publish(slug);
    return at(slug, '/', headers);
  };

  it.each([
    ['es-MX,es;q=0.9,en;q=0.5', '/es/'],
    ['en-US,en;q=0.9', '/en/'],
    ['fr;q=0.9, es;q=0.8', '/es/'],
    ['en;q=0.4, es;q=0.9', '/es/'],
    ['es;q=0.4, en;q=0.9', '/en/'],
    ['es; q=0.4, en; q=0.9', '/en/'],
  ])('sends %s to %s without caching the answer', async (header, location) => {
    const response = await choose({ 'accept-language': header });

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe(location);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('vary')).toBe('Accept-Language, Cookie');
  });

  it.each([['pt-PT,pt;q=0.9,es;q=0.5'], ['pt-BR'], ['fr,de;q=0.9'], ['es;q=0, fr'], ['*'], ['']])(
    'keeps the original for %j',
    async (header) => {
      const response = await choose({ 'accept-language': header });

      expect(response.status).toBe(200);
      expect(response.headers.get('vary')).toBe('Accept-Language, Cookie');
    },
  );

  it('keeps the original when the browser sends no language', async () => {
    expect((await choose({})).status).toBe(200);
  });

  it.each([
    'Googlebot/2.1 (+http://www.google.com/bot.html)',
    'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
    'facebookexternalhit/1.1',
    'WhatsApp/2.23.20.0 A',
    'Twitterbot/1.0',
    'Slackbot-LinkExpanding 1.0',
    'Mozilla/5.0 (compatible; Discordbot/2.0)',
    'TelegramBot (like TwitterBot)',
    'Mozilla/5.0 (compatible; YandexBot/3.0)',
    'curl/8.5.0',
    '',
  ])('does not redirect the visitor %j', async (agent) => {
    await publish('robos');
    const headers = new Headers({ 'accept-language': 'es' });
    if (agent) headers.set('user-agent', agent);

    const response = await worker.fetch(new Request('https://robos.plovatto.dev/', { headers }));

    expect(response.status).toBe(200);
  });

  it('keeps the query of the first visit and never leaves the site', async () => {
    await publish('consulta');

    const tracked = await at('consulta', '/?utm_source=a&ref=b', { 'accept-language': 'es' });
    const sneaky = await at('consulta', '/?//evil.example', { 'accept-language': 'es' });

    expect(tracked.headers.get('location')).toBe('/es/?utm_source=a&ref=b');
    expect(sneaky.headers.get('location')).toBe('/es/?//evil.example');
  });

  it('does not redirect to a language whose object is missing', async () => {
    await publish('semobjeto', { public: 'en,es', pages: ['en'] });

    const lost = await at('semobjeto', '/', { 'accept-language': 'es' });
    const kept = await at('semobjeto', '/', { 'accept-language': 'en' });

    expect(lost.status).toBe(200);
    expect(kept.status).toBe(302);
    expect(kept.headers.get('location')).toBe('/en/');
  });

  it('does not take the CUBOT phone brand for a crawler', async () => {
    await publish('marca');
    const agent = 'Mozilla/5.0 (Linux; Android 12; CUBOT P80) AppleWebKit/537.36 Chrome/130 Mobile';

    const response = await at('marca', '/', { 'accept-language': 'es', 'user-agent': agent });

    expect(response.status).toBe(302);
  });

  it('redirects HEAD requests like GET', async () => {
    await publish('cabecas');

    const response = await at('cabecas', '/', { 'accept-language': 'es' }, 'HEAD');

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('/es/');
  });

  it('answers 304 for the original of a visitor who is not redirected', async () => {
    await publish('etiqueta');
    const etag = (await at('etiqueta', '/')).headers.get('etag') ?? '';

    const response = await at('etiqueta', '/', { 'if-none-match': etag });

    expect(response.status).toBe(304);
  });

  it('keeps the page of the visitor who does not match out of the redirect', async () => {
    await publish('misto');
    await at('misto', '/', { 'accept-language': 'es' });

    const plain = await at('misto', '/', { 'accept-language': 'pt-BR' });

    expect(plain.status).toBe(200);
    expect(await plain.text()).toContain('hreflang');
  });

  it('does not redirect to a language that went offline while the page was cached', async () => {
    await publish('cache');
    expect((await at('cache', '/', { 'accept-language': 'pt-BR' })).status).toBe(200);
    await publish('cache', { public: 'en', offline: 'es' });

    const response = await at('cache', '/', { 'accept-language': 'es' });

    expect(response.status).toBe(200);
    expect((await at('cache', '/es/')).headers.get('location')).toBe('/');
  });
});

describe('remembered language decision', () => {
  it('stops sending visitors to a language that went offline after the language page answers', async () => {
    await publish('lembra');
    expect((await at('lembra', '/', { 'accept-language': 'es' })).status).toBe(302);
    await publish('lembra', { public: 'en', offline: 'es' });

    const stale = await at('lembra', '/', { 'accept-language': 'es' });
    const back = await at('lembra', '/es/');
    const settled = await at('lembra', '/', { 'accept-language': 'es' });

    expect(stale.status).toBe(302);
    expect(back.headers.get('location')).toBe('/');
    expect(settled.status).toBe(200);
  });

  it('keeps the answer of one address and language apart from the others', async () => {
    await publish('lembra3');
    await publish('lembra4', { public: 'en' });

    expect((await at('lembra3', '/', { 'accept-language': 'es' })).status).toBe(302);
    expect((await at('lembra4', '/', { 'accept-language': 'es' })).status).toBe(200);
    expect((await at('lembra3', '/', { 'accept-language': 'en' })).status).toBe(302);
  });
});

describe('language cookie', () => {
  const cookie = (value: string, extra: Record<string, string> = {}) =>
    at('biscoito', '/', { cookie: value, ...extra });

  it('beats the browser language for a public language', async () => {
    await publish('biscoito');

    const response = await cookie('__Host-lang=en', { 'accept-language': 'es' });

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('/en/');
  });

  it('keeps the original for a visitor who chose it', async () => {
    await publish('biscoito');

    const response = await cookie('theme=dark; __Host-lang=pt-BR', { 'accept-language': 'es' });

    expect(response.status).toBe(200);
  });

  it.each([
    ['__Host-lang=zz', '/es/'],
    ['__Host-lang=', '/es/'],
    ['__Host-lang=es"', '/es/'],
    ['__Host-lang=EN', '/es/'],
    ['__Host-lang=fr', '/es/'],
    ['lang=en', '/es/'],
    ['x__Host-lang=en', '/es/'],
  ])('ignores %j and follows the browser language', async (value, location) => {
    await publish('biscoito');

    const response = await cookie(value, { 'accept-language': 'es' });

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe(location);
  });

  it('is ignored for crawlers', async () => {
    await publish('biscoito');

    const response = await cookie('__Host-lang=en', { 'user-agent': 'Googlebot/2.1' });

    expect(response.status).toBe(200);
  });
});

describe('CPU budget of translated routes', () => {
  const large = JSON.stringify(largeSite());
  const languages = { main: 'pt-BR', position: 'top', public: ['en', 'es'] } as const;

  it('renders the largest translated page within the budget', async () => {
    expect(large.length).toBeGreaterThan(200 * 1024);
    expect(translatedPage(large, 'loja.plovatto.dev', languages)).toContain('site-languages');
    await expect(
      assertCpuBudget(() => translatedPage(large, 'loja.plovatto.dev', languages)),
    ).resolves.toBeUndefined();
  });

  it('answers the first-visit redirect and a language route with bounded reads, within the CPU budget', async () => {
    await publish('orcamento');
    const { hostReads, objectReads, objectHeads } = await stillStorage(
      { BUCKET, SITE_HOSTS },
      ['host:orcamento.plovatto.dev'],
      ['sites/id-orcamento/published.json', 'sites/id-orcamento/published/es.json'],
    );

    expect((await at('orcamento', '/', { 'accept-language': 'es' })).status).toBe(302);
    expect(hostReads).toHaveBeenCalledTimes(2);
    expect(objectReads).toHaveBeenCalledTimes(1);
    expect(objectHeads).toHaveBeenCalledTimes(2);

    vi.clearAllMocks();
    expect((await at('orcamento', '/', { 'accept-language': 'es' })).status).toBe(302);
    expect(hostReads).not.toHaveBeenCalled();
    expect(objectReads).not.toHaveBeenCalled();
    expect(objectHeads).not.toHaveBeenCalled();
    await expect(
      assertCpuBudget(() => at('orcamento', '/', { 'accept-language': 'es' })),
    ).resolves.toBeUndefined();

    vi.clearAllMocks();
    expect((await at('orcamento', '/es/')).status).toBe(200);
    expect(hostReads).toHaveBeenCalledTimes(1);
    expect(objectHeads).toHaveBeenCalledTimes(1);
    expect(objectReads).toHaveBeenCalledTimes(1);
    await expect(assertCpuBudget(() => at('orcamento', '/es/'))).resolves.toBeUndefined();
  });
});
