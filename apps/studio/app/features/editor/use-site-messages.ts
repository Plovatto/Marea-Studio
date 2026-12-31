import type { Language, Site } from '@marea/schema';
import { useEffect, useState } from 'react';
import { isMessagesLoaded, loadMessages } from '../../i18n/load-messages.ts';

export const siteMessagesReady = (site: Site) => isMessagesLoaded(site.i18n.main);

interface SiteLanguages {
  main: Language;
  enabled: readonly Language[];
}

export function useSiteMessages({ main, enabled }: SiteLanguages) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    loadMessages([main]).then(
      () => {
        if (current) setFailed(false);
      },
      () => {
        if (current) setFailed(true);
      },
    );
    return () => {
      current = false;
    };
  }, [main]);

  useEffect(() => {
    loadMessages(enabled.filter((language) => language !== main)).catch(() => undefined);
  }, [main, enabled]);

  return { failed };
}
