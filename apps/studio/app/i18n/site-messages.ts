import { hasSiteMessages, provideSiteMessages, type Locale } from '@marea/i18n';
import { siteMessagesOf } from '@marea/i18n/site';
import { loadSiteLocaleMessages } from 'virtual:marea-site-messages';
import { loadWithReload } from './load-messages.ts';
import { SITE_MESSAGES_RELOAD_FLAG } from './reload-once.ts';

const pending = new Map<Locale, Promise<void>>();
const listeners = new Set<() => void>();

function loadOne(locale: Locale) {
  if (hasSiteMessages(locale)) return Promise.resolve();
  const known = pending.get(locale);
  if (known) return known;
  const loading = loadSiteLocaleMessages(locale).then(
    () => {
      provideSiteMessages(locale, siteMessagesOf(locale));
      pending.delete(locale);
      for (const listener of listeners) listener();
    },
    (error: unknown) => {
      pending.delete(locale);
      throw error;
    },
  );
  pending.set(locale, loading);
  return loading;
}

export const loadSiteMessages = async (locales: readonly Locale[]) => {
  await Promise.all(locales.map(loadOne));
};

export const loadPageSiteMessages = (locales: readonly Locale[]) =>
  loadWithReload(() => loadSiteMessages(locales), SITE_MESSAGES_RELOAD_FLAG);

export const areSiteMessagesLoaded = (locales: readonly Locale[]) => locales.every(hasSiteMessages);

export function subscribeSiteMessages(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
