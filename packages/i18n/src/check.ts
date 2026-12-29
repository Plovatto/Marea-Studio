import {
  DEFAULT_LOCALE,
  PLACEHOLDER,
  PLURAL_CATEGORIES,
  type Catalog,
  type Locale,
  type Message,
  type PluralMessage,
} from './catalog.ts';
import { isPluralMessage, requiredCategories } from './plural.ts';

function placeholders(message: string): string {
  return [...new Set([...message.matchAll(PLACEHOLDER)].map((match) => match[0]))]
    .sort((a, b) => a.localeCompare(b))
    .join();
}

function checkPlural(
  locale: Locale,
  key: string,
  message: PluralMessage,
  source: PluralMessage,
): string[] {
  if (message.by !== source.by) return [`${locale}: plural variable differs in "${key}"`];
  const needed = requiredCategories(locale);
  const given = PLURAL_CATEGORIES.filter((category) => message[category] !== undefined);
  const missing = needed.filter((category) => !given.includes(category));
  const extra = given.filter((category) => !needed.includes(category));
  const wanted = placeholders(source.other);
  return [
    ...missing.map((category) => `${locale}: missing form "${category}" in "${key}"`),
    ...extra.map((category) => `${locale}: unused form "${category}" in "${key}"`),
    ...given.flatMap((category) => {
      const text = message[category] ?? '';
      if (text.trim() === '') return [`${locale}: blank form "${category}" in "${key}"`];
      if (placeholders(text) !== wanted)
        return [`${locale}: placeholders differ in "${key}" form "${category}"`];
      return [];
    }),
    ...(wanted.includes(`{${source.by}}`)
      ? []
      : [`${locale}: plural variable "${source.by}" is not used in "${key}"`]),
  ];
}

function checkMessage(locale: Locale, key: string, message: Message, source: Message): string[] {
  if (isPluralMessage(source) !== isPluralMessage(message))
    return [`${locale}: message kind differs in "${key}"`];
  if (isPluralMessage(source) && isPluralMessage(message))
    return checkPlural(locale, key, message, source);
  if (typeof message === 'string' && typeof source === 'string') {
    if (message.trim() === '') return [`${locale}: blank message "${key}"`];
    if (placeholders(message) !== placeholders(source))
      return [`${locale}: placeholders differ in "${key}"`];
  }
  return [];
}

function checkLocale(catalog: Catalog, locale: Locale): string[] {
  const reference = catalog.messages[DEFAULT_LOCALE] ?? {};
  const messages = catalog.messages[locale] ?? {};
  const problems = Object.entries(reference).flatMap(([key, source]) => {
    const message = messages[key];
    if (message === undefined) return [`${locale}: missing key "${key}"`];
    return checkMessage(locale, key, message, source);
  });
  const extra = Object.keys(messages)
    .filter((key) => !(key in reference))
    .map((key) => `${locale}: extra key "${key}"`);
  return [...problems, ...extra];
}

export function checkCatalog(catalog: Catalog): string[] {
  if (!catalog.locales.includes(DEFAULT_LOCALE))
    return [`${DEFAULT_LOCALE}: default locale is not enabled`];
  const disabled = (Object.keys(catalog.messages) as Locale[])
    .filter((locale) => !catalog.locales.includes(locale))
    .map((locale) => `${locale}: locale is not enabled`);
  return [...catalog.locales.flatMap((locale) => checkLocale(catalog, locale)), ...disabled];
}
