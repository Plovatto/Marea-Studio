import { DEFAULT_LOCALE, PLACEHOLDER, type Catalog, type Locale } from './catalog.ts';

function placeholders(message: string): string {
  return [...new Set([...message.matchAll(PLACEHOLDER)].map((match) => match[0]))]
    .sort((a, b) => a.localeCompare(b))
    .join();
}

function checkLocale(catalog: Catalog, locale: Locale): string[] {
  const reference = catalog.messages[DEFAULT_LOCALE] ?? {};
  const messages = catalog.messages[locale] ?? {};
  const problems = Object.entries(reference).flatMap(([key, source]) => {
    const message = messages[key];
    if (message === undefined) return [`${locale}: missing key "${key}"`];
    if (message.trim() === '') return [`${locale}: blank message "${key}"`];
    if (placeholders(message) !== placeholders(source))
      return [`${locale}: placeholders differ in "${key}"`];
    return [];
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
