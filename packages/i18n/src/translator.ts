import { DEFAULT_LOCALE, PLACEHOLDER, type Catalog, type Locale } from './catalog.ts';
import { errors } from './catalogs/errors.ts';
import type { ErrorCode } from './error-codes.ts';

type Values = Partial<Record<string, string | number>>;

function interpolate(catalog: Catalog, locale: Locale, key: string, values: Values = {}) {
  const fallback = catalog.messages[DEFAULT_LOCALE];
  const message = catalog.messages[locale]?.[key] ?? fallback?.[key] ?? '';
  return message.replace(PLACEHOLDER, (_match, name: string) => String(values[name] ?? ''));
}

export const translateError = (locale: Locale, code: ErrorCode, params?: Values) =>
  interpolate(errors, locale, code, params);

type PlaceholderNames<M> = M extends `${string}{${infer Name}}${infer Rest}`
  ? Name | PlaceholderNames<Rest>
  : never;

type Params<M> = [PlaceholderNames<M>] extends [never]
  ? []
  : [params: Record<PlaceholderNames<M>, string | number>];

export function createTranslator<D extends Readonly<Record<string, string>>>(
  catalog: Catalog & { messages: { [DEFAULT_LOCALE]: D } },
) {
  return <K extends keyof D & string>(locale: Locale, key: K, ...[params]: Params<D[K]>) =>
    interpolate(catalog, locale, key, params);
}
