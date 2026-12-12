import type { LANGUAGES } from '@marea/schema';

export type Locale = (typeof LANGUAGES)[number];

export const DEFAULT_LOCALE = 'pt-BR';

export interface Catalog {
  locales: readonly Locale[];
  messages: Partial<Record<Locale, Readonly<Record<string, string>>>>;
}

export function defineCatalog<
  const L extends Locale,
  const D extends Readonly<Record<string, string>>,
>(catalog: {
  locales: readonly (L | typeof DEFAULT_LOCALE)[];
  messages: Record<typeof DEFAULT_LOCALE, D> & Record<L, Record<keyof D, string>>;
}) {
  return catalog;
}

export const PLACEHOLDER = /\{(\w+)\}/g;
