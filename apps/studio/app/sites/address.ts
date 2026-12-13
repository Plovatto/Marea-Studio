import type { ErrorCode } from '@marea/i18n';
import { isReservedSlug, slugSchema } from '@marea/schema';

export function slugError(slug: string): ErrorCode | undefined {
  if (isReservedSlug(slug)) return 'slug.reserved';
  return slugSchema.safeParse(slug).success ? undefined : 'slug.invalid';
}
