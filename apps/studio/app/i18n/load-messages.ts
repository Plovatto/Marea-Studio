import type { Locale } from '@marea/i18n';
import { loadLocaleMessages, LOCALES } from 'virtual:marea-messages';

const FALLBACK_LOCALE: Locale = 'en';

const pending = new Map<Locale, Promise<void>>();

function loadOne(locale: Locale) {
  const known = pending.get(locale);
  if (known) return known;
  const loading = loadLocaleMessages(locale).catch((error: unknown) => {
    pending.delete(locale);
    throw error;
  });
  pending.set(locale, loading);
  return loading;
}

export const loadMessages = async (locales: readonly Locale[]) => {
  await Promise.all(locales.map(loadOne));
};

export const documentLocale = (): Locale =>
  LOCALES.find((locale): locale is Locale => locale === document.documentElement.lang) ??
  FALLBACK_LOCALE;
