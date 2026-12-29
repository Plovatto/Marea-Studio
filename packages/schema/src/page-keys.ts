import type { z } from 'zod';
import { customStyles } from './custom-style.ts';
import { i18n } from './i18n.ts';
import { nav } from './nav.ts';
import type { KeyList } from './object-shape.ts';
import { sectionSchema } from './section.ts';
import { siteSchema } from './site.ts';
import { theme } from './theme.ts';

const keyListOf = (shape: Readonly<Record<string, z.ZodType>>): KeyList => ({
  all: Object.keys(shape),
  required: Object.entries(shape)
    .filter(([, field]) => !field.safeParse(undefined).success)
    .map(([key]) => key),
});

export const PAGE_KEYS = {
  site: keyListOf(siteSchema.shape),
  meta: keyListOf(siteSchema.shape.meta.shape),
  theme: keyListOf(theme.shape),
  nav: keyListOf(nav.shape),
  i18n: keyListOf(i18n.shape),
  customStyles: keyListOf(customStyles.shape),
} as const;

export const SECTION_KEYS: ReadonlyMap<string, { section: KeyList; content: KeyList }> = new Map(
  sectionSchema.options.map((option) => [
    option.shape.type.value,
    { section: keyListOf(option.shape), content: keyListOf(option.shape.content.shape) },
  ]),
);
