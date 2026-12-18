import type { Locale } from '@marea/i18n';
import type { Site } from '@marea/schema';

export interface NavPanelProps {
  locale: Locale;
  site: Site;
  change: (operation: (site: Site) => Site, editing?: string) => void;
  onDone: () => void;
  announce: (message: string) => void;
}
