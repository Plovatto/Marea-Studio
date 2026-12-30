import type { Locale } from '@marea/i18n';
import { BUNDLED, loadLocaleMessages, LOCALES } from 'virtual:marea-messages';
import { clearReloadFlag, reloadOnce } from './reload-once.ts';

const FALLBACK_LOCALE: Locale = 'en';
const LOAD_ATTEMPTS = 2;

const pending = new Map<Locale, Promise<void>>();
const loaded = new Set<Locale>();

function loadOne(locale: Locale) {
  const known = pending.get(locale);
  if (known) return known;
  const loading = loadLocaleMessages(locale).then(
    () => {
      loaded.add(locale);
    },
    (error: unknown) => {
      pending.delete(locale);
      throw error;
    },
  );
  pending.set(locale, loading);
  return loading;
}

export const loadMessages = async (locales: readonly Locale[]) => {
  await Promise.all(locales.map(loadOne));
};

export const isMessagesLoaded = (locale: Locale) => BUNDLED || loaded.has(locale);

export const documentLocale = (): Locale =>
  LOCALES.find((locale): locale is Locale => locale === document.documentElement.lang) ??
  FALLBACK_LOCALE;

const settles = (load: () => Promise<void>) =>
  load().then(
    () => true,
    () => false,
  );

export async function loadWithReload(load: () => Promise<void>) {
  for (let attempt = 0; attempt < LOAD_ATTEMPTS; attempt += 1) {
    if (await settles(load)) {
      clearReloadFlag();
      return true;
    }
  }
  reloadOnce();
  return false;
}

export const loadPageMessages = (locale: Locale) => loadWithReload(() => loadMessages([locale]));
