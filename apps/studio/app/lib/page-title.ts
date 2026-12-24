import { DEFAULT_LOCALE, type Locale } from '@marea/i18n';
import { LANGUAGES } from '@marea/schema';

const PRODUCT = 'Marea Studio';

interface RouteMatch {
  id: string;
  loaderData?: unknown;
}

function rootLocale(matches: readonly (RouteMatch | undefined)[]): Locale {
  const data = matches.find((match) => match?.id === 'root')?.loaderData;
  const value = typeof data === 'object' && data !== null && 'locale' in data ? data.locale : null;
  return LANGUAGES.find((language) => language === value) ?? DEFAULT_LOCALE;
}

export function pageTitle(
  matches: readonly (RouteMatch | undefined)[],
  title: (locale: Locale) => string,
) {
  return [{ title: `${title(rootLocale(matches))} · ${PRODUCT}` }];
}
