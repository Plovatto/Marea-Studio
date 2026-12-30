import {
  DEFAULT_LOCALE,
  PLACEHOLDER,
  type Catalog,
  type Locale,
  type Message,
  type PluralMessage,
} from './catalog.ts';
import { errors } from './catalogs/errors.ts';
import type { ErrorCode } from './error-codes.ts';
import { isPluralMessage, pluralText } from './plural.ts';

export type Values = Partial<Record<string, string | number>>;

export const fill = (message: string, values: Values = {}) =>
  message.replace(PLACEHOLDER, (_match, name: string) => String(values[name] ?? ''));

function render(message: Message, locale: Locale, values: Values) {
  if (!isPluralMessage(message)) return fill(message, values);
  const count = Number(values[message.by]);
  const text = Number.isFinite(count) ? pluralText(message, locale, count) : message.other;
  return fill(text, values);
}

const anyLoaded = (catalog: Catalog, key: string) =>
  Object.values(catalog.messages).find((messages) => messages[key] !== undefined)?.[key];

function interpolate(catalog: Catalog, locale: Locale, key: string, values: Values = {}) {
  const fallback = catalog.messages[DEFAULT_LOCALE];
  const message = catalog.messages[locale]?.[key] ?? fallback?.[key] ?? anyLoaded(catalog, key);
  return message === undefined ? '' : render(message, locale, values);
}

export const translateError = (locale: Locale, code: ErrorCode, params?: Values) =>
  interpolate(errors, locale, code, params);

type TextsOf<M> = M extends PluralMessage ? M[Exclude<keyof M, 'by'>] : M;

type PlaceholderNames<M> = M extends `${string}{${infer Name}}${infer Rest}`
  ? Name | PlaceholderNames<Rest>
  : never;

type NamesOf<M> = M extends PluralMessage
  ? PlaceholderNames<Extract<TextsOf<M>, string>> | M['by']
  : PlaceholderNames<M>;

export type Params<M> = [NamesOf<M>] extends [never]
  ? []
  : [params: Record<NamesOf<M>, string | number>];

export function createTranslator<D extends Readonly<Record<string, Message>>>(
  catalog: Catalog & { messages: { [DEFAULT_LOCALE]: D } },
) {
  return <K extends keyof D & string>(locale: Locale, key: K, ...[params]: Params<D[K]>) =>
    interpolate(catalog, locale, key, params);
}
