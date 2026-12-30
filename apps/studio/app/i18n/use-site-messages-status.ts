import type { Locale } from '@marea/i18n';
import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  areSiteMessagesLoaded,
  loadPageSiteMessages,
  loadSiteMessages,
  subscribeSiteMessages,
} from './site-messages.ts';

export type SiteMessagesStatus = 'loading' | 'ready' | 'failed';

export function useSiteMessagesStatus(locale: Locale): SiteMessagesStatus {
  const ready = useSyncExternalStore(
    subscribeSiteMessages,
    () => areSiteMessagesLoaded([locale]),
    () => false,
  );
  const [failedLocale, setFailedLocale] = useState<Locale | null>(null);

  useEffect(() => {
    if (areSiteMessagesLoaded([locale])) return undefined;
    let current = true;
    loadSiteMessages([locale]).catch(() => {
      if (current) setFailedLocale(locale);
    });
    return () => {
      current = false;
    };
  }, [locale]);

  if (ready) return 'ready';
  return failedLocale === locale ? 'failed' : 'loading';
}

export function useSiteMessagesBeforeMount(site: Locale, owner: Locale) {
  const key = `${site}/${owner}`;
  const [settledKey, setSettledKey] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    void loadPageSiteMessages([site, owner]).then(() => {
      if (current) setSettledKey(`${site}/${owner}`);
    });
    return () => {
      current = false;
    };
  }, [site, owner]);

  return settledKey === key;
}
