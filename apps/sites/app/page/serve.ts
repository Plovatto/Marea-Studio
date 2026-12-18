import { env } from 'cloudflare:workers';
import { localeFromHeader } from '@marea/i18n';
import { addressOf, hostKey, publishedKey, slugOfHost } from '@marea/schema';
import { sha256Hex } from '@marea/worker-kit';
import { parseEnv } from '../../workers/env.ts';
import { messagePage, sitePage } from './documents.ts';

const TTL_SECONDS = 30;
const KV_TTL_SECONDS = 60;
const HTML = 'text/html; charset=utf-8';

function message(request: Request, status: 404 | 500) {
  const locale = localeFromHeader(request.headers.get('accept-language'));
  const body = messagePage(locale, status === 404 ? 'notFound' : 'error');
  return new Response(body, {
    status,
    headers: { 'content-type': HTML, 'cache-control': 'no-store' },
  });
}

export function siteIdAt(address: string) {
  const { SITE_HOSTS } = parseEnv(env);
  return SITE_HOSTS.get(hostKey(address), { cacheTtl: KV_TTL_SECONDS });
}

export const slugOfRequest = (url: URL) =>
  slugOfHost(url.hostname, import.meta.env.MODE === 'development');

async function publishedJson(address: string) {
  const siteId = await siteIdAt(address);
  if (!siteId) return undefined;
  return (await parseEnv(env).BUCKET.get(publishedKey(siteId)))?.text();
}

async function render(address: string) {
  const json = await publishedJson(address);
  if (json === undefined) return undefined;
  const html = sitePage(json, address);
  return new Response(html, {
    headers: {
      'content-type': HTML,
      'cache-control': `public, max-age=${String(TTL_SECONDS)}`,
      etag: `"${await sha256Hex(html)}"`,
    },
  });
}

async function cachedPage(address: string) {
  const key = `https://${address}/`;
  const cached = await caches.default.match(key);
  if (cached) return cached;
  const page = await render(address);
  if (page) await caches.default.put(key, page.clone());
  return page;
}

export const matches = (header: string | null, etag: string | null) =>
  (header ?? '').split(',').some((entry) => entry.trim().replace(/^W\//, '') === etag);

export async function servePage(request: Request) {
  const url = new URL(request.url);
  const slug = slugOfRequest(url);
  if (!slug || url.pathname !== '/') return message(request, 404);
  try {
    const page = await cachedPage(addressOf(slug));
    if (!page) return message(request, 404);
    const unchanged = matches(request.headers.get('if-none-match'), page.headers.get('etag'));
    if (unchanged) return new Response(null, { status: 304, headers: page.headers });
    return request.method === 'HEAD' ? new Response(null, page) : page;
  } catch {
    console.error('page rendering failed');
    return message(request, 500);
  }
}
