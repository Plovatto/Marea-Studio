import { env } from 'cloudflare:workers';
import { localeFromHeader } from '@marea/i18n';
import {
  ADMIN_PATH,
  addressOf,
  adminPath,
  checkFramePath,
  hostKey,
  languageOfSegment,
  languagePath,
  parseCustomHostname,
  publishedKey,
  publishedLanguageKey,
  readHost,
  slugOfHost,
  type Language,
} from '@marea/schema';
import { SiteError } from '@marea/schema/migrations';
import { logFailure, sha256Hex } from '@marea/worker-kit';
import siteBuild from 'virtual:site-build';
import { parseEnv } from '../../workers/env.ts';
import { CHECK_HEADER, hasCheckFrame, messagePage, sitePage, translatedPage } from './documents.ts';
import { firstTextHash, STYLE_HASH_HEADER } from './first-text.ts';
import { languagesOf, preferredLanguage, type PageLanguages } from './languages.ts';
import { readPublishedText } from './published-site.ts';
import { robotsTxt, ROBOTS_PATH, SITEMAP_PATH, sitemapXml } from './seo.ts';

const TTL_SECONDS = 30;
const KV_TTL_SECONDS = 60;
const HTML = 'text/html; charset=utf-8';
const LANGUAGES_HEADER = 'x-mb-languages';
const VARY = 'Accept-Language, Cookie';
const LANGUAGE_DECISIONS = '_language-decisions';
const shortCache = `public, max-age=${String(TTL_SECONDS)}`;

const MESSAGES = { 404: 'notFound', 500: 'error', 503: 'unavailable' } as const;

function message(request: Request, status: keyof typeof MESSAGES) {
  const locale = localeFromHeader(request.headers.get('accept-language'));
  const body = messagePage(locale, MESSAGES[status]);
  return new Response(body, {
    status,
    headers: {
      'content-type': HTML,
      'cache-control': 'no-store',
      ...(status === 503 ? { 'retry-after': '300' } : {}),
    },
  });
}

export async function hostAt(address: string) {
  const { SITE_HOSTS } = parseEnv(env);
  const value = await SITE_HOSTS.get(hostKey(address), { cacheTtl: KV_TTL_SECONDS });
  return value ? readHost(value) : undefined;
}

export function addressOfRequest(url: URL) {
  const slug = slugOfHost(url.hostname, import.meta.env.MODE === 'development');
  return slug ? addressOf(slug) : parseCustomHostname(url.hostname);
}

const moved = (slug: string, path = '/') =>
  new Response(null, {
    status: 302,
    headers: { location: `https://${addressOf(slug)}${path}`, 'cache-control': shortCache },
  });

const decisionKey = (address: string, language: Language) =>
  `https://${address}/${LANGUAGE_DECISIONS}/${language}`;

async function toOriginal(address: string, language: Language) {
  await caches.default.delete(decisionKey(address, language));
  return new Response(null, {
    status: 302,
    headers: { location: '/', 'cache-control': 'no-store' },
  });
}

const pageTag = async (...parts: readonly string[]) =>
  `"${await sha256Hex(JSON.stringify([siteBuild, ...parts]))}"`;

const metadataOf = (object: { customMetadata?: Record<string, string> | undefined }) =>
  JSON.stringify(object.customMetadata ?? {});

async function pageResponse(html: string, etag: string, extra: Record<string, string> = {}) {
  const styleHash = await firstTextHash(html);
  return new Response(html, {
    headers: {
      'content-type': HTML,
      'cache-control': shortCache,
      etag,
      ...(hasCheckFrame(html) ? { [CHECK_HEADER]: '1' } : {}),
      ...(styleHash === undefined ? {} : { [STYLE_HASH_HEADER]: styleHash }),
      ...extra,
    },
  });
}

const frameOf = (siteId: string) => `${parseEnv(env).STUDIO_ORIGIN}${checkFramePath(siteId)}`;

async function render(address: string) {
  const target = await hostAt(address);
  if (!target) return undefined;
  if (target.redirectTo !== undefined) return moved(target.redirectTo);
  const { BUCKET, IMAGES_PUBLIC_ORIGIN: images } = parseEnv(env);
  const object = await BUCKET.get(publishedKey(target.siteId));
  if (!object) return undefined;
  const languages = languagesOf(object.customMetadata);
  const frame = frameOf(target.siteId);
  const etag = await pageTag(address, frame, metadataOf(object), object.etag, images ?? '');
  const html = sitePage(await readPublishedText(object), address, languages, frame, images);
  return await pageResponse(
    html,
    etag,
    languages ? { [LANGUAGES_HEADER]: [languages.main, ...languages.public].join(',') } : {},
  );
}

async function renderLanguage(address: string, language: Language, path: string) {
  const target = await hostAt(address);
  if (!target) return undefined;
  if (target.redirectTo !== undefined) return moved(target.redirectTo, path);
  const { BUCKET, IMAGES_PUBLIC_ORIGIN: images } = parseEnv(env);
  const published = await BUCKET.head(publishedKey(target.siteId));
  if (!published) return undefined;
  const languages = languagesOf(published.customMetadata);
  if (!languages?.public.includes(language)) return toOriginal(address, language);
  const object = await BUCKET.get(publishedLanguageKey(target.siteId, language));
  if (!object) return toOriginal(address, language);
  const frame = frameOf(target.siteId);
  const etag = await pageTag(
    address,
    frame,
    language,
    metadataOf(published),
    object.etag,
    images ?? '',
  );
  const html = translatedPage(await readPublishedText(object), address, languages, frame, images);
  return await pageResponse(html, etag);
}

const CRAWL_FILES = {
  robots: { path: ROBOTS_PATH, type: 'text/plain; charset=utf-8' },
  sitemap: { path: SITEMAP_PATH, type: 'application/xml; charset=utf-8' },
} as const;

type CrawlFile = keyof typeof CRAWL_FILES;

async function crawlFile(address: string, kind: CrawlFile) {
  const target = await hostAt(address);
  if (!target) return undefined;
  const { path, type } = CRAWL_FILES[kind];
  if (target.redirectTo !== undefined) return moved(target.redirectTo, path);
  const published = await parseEnv(env).BUCKET.head(publishedKey(target.siteId));
  if (!published) return undefined;
  const indexable = published.customMetadata?.noindex !== '1';
  if (kind === 'sitemap' && !indexable) return undefined;
  const body =
    kind === 'robots'
      ? robotsTxt(address, indexable)
      : sitemapXml(address, languagesOf(published.customMetadata), published.uploaded);
  return new Response(body, {
    headers: {
      'content-type': type,
      'cache-control': shortCache,
      etag: `"${await sha256Hex(body)}"`,
    },
  });
}

async function isPublic(address: string, language: Language) {
  const target = await hostAt(address);
  if (!target || target.redirectTo !== undefined) return false;
  const { BUCKET } = parseEnv(env);
  const [published, object] = await Promise.all([
    BUCKET.head(publishedKey(target.siteId)),
    BUCKET.head(publishedLanguageKey(target.siteId, language)),
  ]);
  return (
    object !== null && languagesOf(published?.customMetadata)?.public.includes(language) === true
  );
}

export async function fromCache(key: string, load: () => Promise<Response | undefined>) {
  const cached = await caches.default.match(key);
  if (cached) return cached;
  const fresh = await load();
  if (fresh?.status === 200) await caches.default.put(key, fresh.clone());
  return fresh;
}

function isUnchanged(request: Request, response: Response) {
  const etag = response.headers.get('etag');
  const header = request.headers.get('if-none-match');
  if (response.status !== 200 || etag === null || header === null) return false;
  if (header.trim() === '*') return true;
  return header.split(',').some((entry) => entry.trim().replace(/^W\//, '') === etag);
}

export function answer(request: Request, response: Response) {
  if (isUnchanged(request, response)) {
    return new Response(null, { status: 304, headers: response.headers });
  }
  return request.method === 'HEAD' ? new Response(null, response) : response;
}

const PUBLIC_ANSWER = 'public';

async function isPublicCached(address: string, language: Language) {
  const decision = await fromCache(
    decisionKey(address, language),
    async () =>
      new Response((await isPublic(address, language)) ? PUBLIC_ANSWER : 'private', {
        headers: { 'cache-control': shortCache },
      }),
  );
  return (await decision?.text()) === PUBLIC_ANSWER;
}

const asLanguages = (value: string): PageLanguages | undefined => {
  const [main, ...rest] = value.split(',');
  return languagesOf({ main: main ?? '', public: rest.join(',') });
};

async function withDetection(request: Request, address: string, page: Response, search: string) {
  const header = page.headers.get(LANGUAGES_HEADER);
  const languages = header === null ? undefined : asLanguages(header);
  if (!languages) return page;
  const language = preferredLanguage(request, languages);
  if (language !== languages.main && (await isPublicCached(address, language))) {
    return new Response(null, {
      status: 302,
      headers: {
        location: `${languagePath(language)}${search}`,
        'cache-control': 'no-store',
        vary: VARY,
      },
    });
  }
  const plain = new Response(page.body, page);
  plain.headers.delete(LANGUAGES_HEADER);
  plain.headers.set('vary', VARY);
  return plain;
}

async function toPanel(address: string) {
  const target = await hostAt(address);
  if (!target) return undefined;
  if (target.redirectTo !== undefined) return moved(target.redirectTo, ADMIN_PATH);
  const { BUCKET, STUDIO_ORIGIN } = parseEnv(env);
  if (!(await BUCKET.head(publishedKey(target.siteId)))) return undefined;
  return new Response(null, {
    status: 302,
    headers: {
      location: `${STUDIO_ORIGIN}${adminPath(target.siteId)}`,
      'cache-control': 'no-store',
    },
  });
}

function routeOf({ pathname }: URL) {
  if (pathname === '/') return { kind: 'root' } as const;
  if (pathname === ROBOTS_PATH) return { kind: 'robots' } as const;
  if (pathname === SITEMAP_PATH) return { kind: 'sitemap' } as const;
  if (pathname === ADMIN_PATH || pathname === `${ADMIN_PATH}/`) return { kind: 'admin' } as const;
  const [, segment = '', ...rest] = pathname.split('/');
  const language = languageOfSegment(segment);
  if (language === undefined) return undefined;
  if (rest.length === 0) return { kind: 'slash', language } as const;
  return rest.length === 1 && rest[0] === ''
    ? ({ kind: 'language', language } as const)
    : undefined;
}

export async function servePage(request: Request) {
  const url = new URL(request.url);
  const address = addressOfRequest(url);
  const route = routeOf(url);
  if (!address || !route) return message(request, 404);
  if (route.kind === 'slash') {
    const location = `${languagePath(route.language)}${url.search}`;
    return new Response(null, { status: 302, headers: { location, 'cache-control': shortCache } });
  }
  try {
    if (route.kind === 'admin')
      return answer(request, (await toPanel(address)) ?? message(request, 404));
    if (route.kind === 'robots' || route.kind === 'sitemap') {
      const { kind } = route;
      const file = await fromCache(`https://${address}${url.pathname}`, () =>
        crawlFile(address, kind),
      );
      return answer(request, file ?? message(request, 404));
    }
    const page = await fromCache(`https://${address}${url.pathname}`, () =>
      route.kind === 'language'
        ? renderLanguage(address, route.language, url.pathname)
        : render(address),
    );
    if (!page) return message(request, 404);
    const decided =
      route.kind === 'root' ? await withDetection(request, address, page, url.search) : page;
    return answer(request, decided);
  } catch (error) {
    if (error instanceof SiteError && error.code === 'NEWER_VERSION') {
      console.error('page needs a newer worker');
      return message(request, 503);
    }
    logFailure('page rendering failed', error);
    return message(request, 500);
  }
}
