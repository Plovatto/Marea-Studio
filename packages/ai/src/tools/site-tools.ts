import { LIMITS, lineSchema, themeSchema } from '@marea/schema';
import { z } from 'zod';
import { defineTool, definedOnly, hasAnyValue } from './define.ts';

const NEEDS_A_FIELD = 'needs at least one field';

export const setTheme = defineTool({
  name: 'set_theme',
  description:
    'Change the look of the whole page: colors (hex), fonts, title size and case, corner radius, button and card style, button size, and how lively the page feels (energy). Send only the fields to change.',
  args: themeSchema.partial().refine(hasAnyValue, NEEDS_A_FIELD),
  apply: (site, changes) => ({
    candidate: { ...site, theme: { ...site.theme, ...definedOnly(changes) } },
  }),
});

export const setMeta = defineTool({
  name: 'set_meta',
  description: 'Change the page title and the short description shown in search results.',
  args: z
    .strictObject({
      title: lineSchema(1, LIMITS.metaTitle).optional(),
      description: lineSchema(0, LIMITS.metaDescription).optional(),
    })
    .refine(hasAnyValue, NEEDS_A_FIELD),
  apply: (site, changes) => ({
    candidate: { ...site, meta: { ...site.meta, ...definedOnly(changes) } },
  }),
});
