import { z } from 'zod';
import { line } from './fields.ts';
import { LIMITS } from './limits.ts';

const SMOKE_SLUG = 'smoke-test';

const PLATFORM_SLUGS = new Set([
  'admin',
  'api',
  'app',
  'assets',
  'blog',
  'cdn',
  'docs',
  'help',
  'img',
  'mail',
  'marea',
  'marea-studio',
  'painel-marea',
  SMOKE_SLUG,
  'sites',
  'static',
  'status',
  'studio',
  'www',
]);

const MISLEADING_SLUGS = new Set([
  'account',
  'autoconfig',
  'autodiscover',
  'billing',
  'conta',
  'entrar',
  'login',
  'mta-sts',
  'pagamento',
  'security',
  'seguranca',
  'support',
  'suporte',
]);

const RESERVED_PREFIX = 'marea';

export const isReservedSlug = (slug: string) =>
  PLATFORM_SLUGS.has(slug) || MISLEADING_SLUGS.has(slug) || slug.startsWith(RESERVED_PREFIX);

export const slugFormatSchema = z
  .string()
  .min(LIMITS.slugMin)
  .max(LIMITS.slugMax)
  .regex(/^[a-z0-9-]+$/)
  .refine((slug) => !slug.startsWith('-') && !slug.endsWith('-'), 'cannot start or end with -')
  .refine((slug) => !slug.includes('--'), 'cannot contain --');

const hostedSlugSchema = slugFormatSchema.refine((slug) => !PLATFORM_SLUGS.has(slug));

export const slugSchema = slugFormatSchema.refine((slug) => !isReservedSlug(slug), 'is reserved');

export const siteNameSchema = line(1, LIMITS.siteName);

const SITE_DOMAIN = 'plovatto.dev';

export const addressOf = (slug: string) => `${slug}.${SITE_DOMAIN}`;

export const isPlatformHost = (hostname: string) =>
  hostname === SITE_DOMAIN || hostname.endsWith(`.${SITE_DOMAIN}`);

export const hostKey = (address: string) => `host:${address}`;

export const ADMIN_PATH = '/admin';

export const adminPath = (siteId: string) => `${ADMIN_PATH}/${siteId}`;

const REDIRECT_PREFIX = 'redirect:';

export const hostRedirect = (siteId: string, slug: string) => `${REDIRECT_PREFIX}${siteId}:${slug}`;

export function readHost(value: string): { siteId: string; redirectTo?: string } | undefined {
  if (!value.startsWith(REDIRECT_PREFIX)) return { siteId: value };
  const target = value.slice(REDIRECT_PREFIX.length);
  const split = target.lastIndexOf(':');
  const slug = hostedSlugSchema.safeParse(target.slice(split + 1));
  if (split < 1 || !slug.success) return undefined;
  return { siteId: target.slice(0, split), redirectTo: slug.data };
}

export const siteStoragePrefix = (siteId: string) => `sites/${siteId}/`;

export const publishedKey = (siteId: string) => `${siteStoragePrefix(siteId)}published.json`;

export const publishedLanguageKey = (siteId: string, language: string) =>
  `${siteStoragePrefix(siteId)}published/${language}.json`;

export const publishedLanguageKeys = (siteId: string, languages: readonly string[]) =>
  languages.map((language) => publishedLanguageKey(siteId, language));

export const imagePrefix = (siteId: string) => `${siteStoragePrefix(siteId)}img/`;

export const publicImagePrefix = (siteId: string) => `${siteStoragePrefix(siteId)}pub/`;

export const smallImagePrefix = (siteId: string) => `${siteStoragePrefix(siteId)}img-small/`;

export function slugOfHost(hostname: string, allowLocalhost: boolean): string | undefined {
  const name = hostname.endsWith('.') ? hostname.slice(0, -1) : hostname;
  const suffixes = allowLocalhost ? [SITE_DOMAIN, 'localhost'] : [SITE_DOMAIN];
  const suffix = suffixes.find((domain) => name.endsWith(`.${domain}`));
  if (!suffix) return undefined;
  const label = name.slice(0, -suffix.length - 1);
  if (label === SMOKE_SLUG) return label;
  const slug = hostedSlugSchema.safeParse(label);
  return slug.success ? slug.data : undefined;
}
