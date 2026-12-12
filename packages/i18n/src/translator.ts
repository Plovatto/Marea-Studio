import { DEFAULT_LOCALE, PLACEHOLDER, type Catalog, type Locale } from './catalog.ts';

type PlaceholderNames<M> = M extends `${string}{${infer Name}}${infer Rest}`
  ? Name | PlaceholderNames<Rest>
  : never;

type Params<M> = [PlaceholderNames<M>] extends [never]
  ? []
  : [params: Record<PlaceholderNames<M>, string | number>];

export function createTranslator<D extends Readonly<Record<string, string>>>(
  catalog: Catalog & { messages: { [DEFAULT_LOCALE]: D } },
) {
  return <K extends keyof D & string>(locale: Locale, key: K, ...[params]: Params<D[K]>) => {
    const fallback: Partial<Record<string, string>> = catalog.messages[DEFAULT_LOCALE];
    const message = catalog.messages[locale]?.[key] ?? fallback[key] ?? '';
    const values: Partial<Record<string, string | number>> = params ?? {};
    return message.replace(PLACEHOLDER, (_match, name: string) => String(values[name] ?? ''));
  };
}
