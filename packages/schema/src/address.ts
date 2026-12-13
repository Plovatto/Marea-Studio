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
