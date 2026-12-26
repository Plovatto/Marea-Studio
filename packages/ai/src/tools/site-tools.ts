import { followTheme } from '@marea/effects';
import {
  CUSTOM_LOOK_KINDS,
  CUSTOM_STYLE_SLOTS,
  LIMITS,
  lineSchema,
  releaseOwnStyles,
  themeSchema,
  type Site,
} from '@marea/schema';
import { z } from 'zod';
import { defineTool, definedOnly, hasAnyValue, MISSING } from './define.ts';

const NEEDS_A_FIELD = 'needs at least one field';

type ThemeChanges = Partial<Record<'customButton' | 'customCard', string | undefined>>;

const picksMissingStyle = (site: Site, changes: ThemeChanges) =>
  CUSTOM_LOOK_KINDS.some((kind) => {
    const picked = changes[CUSTOM_STYLE_SLOTS[kind]];
    return picked !== undefined && !site.customStyles[kind].some((style) => style.id === picked);
  });

export const setTheme = defineTool({
  name: 'set_theme',
  description:
    'Change the look of the whole page: colors (hex), fonts, title size and case, corner radius, button and card style, button size, and how lively the page feels (energy). customButton and customCard pick an own style already in this site; a built-in button or card style replaces the own one. Send only the fields to change.',
  args: themeSchema.partial().refine(hasAnyValue, NEEDS_A_FIELD),
  apply: (site, changes) => {
    if (picksMissingStyle(site, changes)) return MISSING;
    const changed = definedOnly(changes);
    return {
      candidate: followTheme(site, releaseOwnStyles({ ...site.theme, ...changed }, changed)),
    };
  },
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
