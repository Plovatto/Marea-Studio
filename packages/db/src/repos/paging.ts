import { z } from 'zod';
import { siteIdSchema } from '../ids.ts';

const MAX_PAGE = 100;

export const pageQuery = z.strictObject({
  before: siteIdSchema.optional(),
  size: z.int().min(1).max(MAX_PAGE),
});

export function pageOf<Row extends { id: string }>(rows: readonly Row[], size: number) {
  const page = rows.slice(0, size);
  return { page, next: rows.length > size ? (page.at(-1)?.id ?? null) : null };
}
