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

export function useSiteMessagesBeforeMount(site: Locale, owner: Locale): SiteMessagesStatus {
  const key = `${site}/${owner}`;
  const [settled, setSettled] = useState<{ key: string; ready: boolean } | null>(null);

  useEffect(() => {
    let current = true;
    void loadPageSiteMessages([site, owner]).then((result) => {
      if (current && result !== 'reloading') setSettled({ key, ready: result === 'ready' });
    });
    return () => {
      current = false;
    };
  }, [site, owner, key]);

  if (settled?.key !== key) return 'loading';
  return settled.ready ? 'ready' : 'failed';
}
