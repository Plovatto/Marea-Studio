import { z } from 'zod';
import { line } from './fields.ts';
import { LIMITS } from './limits.ts';

const RESERVED_SLUGS = new Set([
  'admin',
  'api',
  'app',
  'assets',
  'blog',
  'cdn',
  'docs',
  'help',
  'mail',
  'marea',
  'painel-marea',
  'static',
  'status',
  'studio',
  'www',
]);

export const isReservedSlug = (slug: string) => RESERVED_SLUGS.has(slug);

export const slugSchema = z
  .string()
  .min(LIMITS.slugMin)
  .max(LIMITS.slugMax)
  .regex(/^[a-z0-9-]+$/)
  .refine((slug) => !slug.startsWith('-') && !slug.endsWith('-'), 'cannot start or end with -')
  .refine((slug) => !slug.includes('--'), 'cannot contain --')
  .refine((slug) => !isReservedSlug(slug), 'is reserved');

export const siteNameSchema = line(1, LIMITS.siteName);

const SITE_DOMAIN = 'plovatto.dev';

export const addressOf = (slug: string) => `${slug}.${SITE_DOMAIN}`;

export const hostKey = (address: string) => `host:${address}`;

export const publishedKey = (siteId: string) => `sites/${siteId}/published.json`;

export function slugOfHost(hostname: string, allowLocalhost: boolean): string | undefined {
  const name = hostname.endsWith('.') ? hostname.slice(0, -1) : hostname;
  const suffixes = allowLocalhost ? [SITE_DOMAIN, 'localhost'] : [SITE_DOMAIN];
  const suffix = suffixes.find((domain) => name.endsWith(`.${domain}`));
  if (!suffix) return undefined;
  const slug = slugSchema.safeParse(name.slice(0, -suffix.length - 1));
  return slug.success ? slug.data : undefined;
}
