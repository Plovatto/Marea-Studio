import type { Language } from '@marea/schema';
import { useEffect } from 'react';
import { loadMessages } from '../../i18n/load-messages.ts';

export function useSiteMessages(languages: readonly Language[]) {
  useEffect(() => {
    void loadMessages(languages);
  }, [languages]);
}
