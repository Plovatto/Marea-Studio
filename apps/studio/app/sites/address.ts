import type { ErrorCode } from '@marea/i18n';
import { isReservedSlug, slugFormatSchema, slugSchema } from '@marea/schema';

export const slugFormatError = (slug: string): ErrorCode | undefined =>
  slugFormatSchema.safeParse(slug).success ? undefined : 'slug.invalid';

export function slugError(slug: string): ErrorCode | undefined {
  if (isReservedSlug(slug)) return 'slug.reserved';
  return slugSchema.safeParse(slug).success ? undefined : 'slug.invalid';
}
