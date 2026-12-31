import type { Locale } from '@marea/i18n';

export const loadSiteLocaleMessages = (locale: Locale) =>
  Promise.resolve(locale).then(() => undefined);
