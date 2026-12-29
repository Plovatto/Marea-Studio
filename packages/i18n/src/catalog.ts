import type { LANGUAGES } from '@marea/schema';

export type Locale = (typeof LANGUAGES)[number];

export const DEFAULT_LOCALE = 'pt-BR';

export const PLURAL_CATEGORIES = ['zero', 'one', 'two', 'few', 'many', 'other'] as const;

export type PluralCategory = (typeof PLURAL_CATEGORIES)[number];

export interface PluralMessage extends Readonly<Partial<Record<PluralCategory, string>>> {
  readonly by: string;
  readonly other: string;
}

export type Message = string | PluralMessage;

export interface Catalog {
  locales: readonly Locale[];
  messages: Partial<Record<Locale, Readonly<Record<string, Message>>>>;
}

type Translated<D> = { [Key in keyof D]: D[Key] extends string ? string : PluralMessage };

export function defineCatalog<
  const L extends Locale,
  const D extends Readonly<Record<string, Message>>,
>(catalog: {
  locales: readonly (L | typeof DEFAULT_LOCALE)[];
  messages: Record<typeof DEFAULT_LOCALE, D> & Record<L, Translated<D>>;
}) {
  return catalog;
}

export const PLACEHOLDER = /\{(\w+)\}/g;
