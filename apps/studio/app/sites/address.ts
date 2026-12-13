import type { ErrorCode } from '@marea/i18n';
import { isReservedSlug, slugSchema } from '@marea/schema';

const SITE_DOMAIN = 'plovatto.dev';

export const addressOf = (slug: string) => `${slug}.${SITE_DOMAIN}`;

export const hostKey = (slug: string) => `host:${addressOf(slug)}`;

export function slugError(slug: string): ErrorCode | undefined {
  if (isReservedSlug(slug)) return 'slug.reserved';
  return slugSchema.safeParse(slug).success ? undefined : 'slug.invalid';
}
