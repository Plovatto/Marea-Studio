import type { Language, Site } from '@marea/schema';
import { useCallback, useEffect, useState } from 'react';
import { isMessagesLoaded, loadMessages } from '../../i18n/load-messages.ts';

export const siteMessagesReady = (site: Site) => isMessagesLoaded(site.i18n.main);

interface SiteLanguages {
  main: Language;
  enabled: readonly Language[];
}

export function useSiteMessages({ main, enabled }: SiteLanguages) {
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    loadMessages([main, ...enabled]).then(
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
  }, [main, enabled, attempt]);

  const retry = useCallback(() => {
    setAttempt((count) => count + 1);
  }, []);

  return { failed, retry };
}
