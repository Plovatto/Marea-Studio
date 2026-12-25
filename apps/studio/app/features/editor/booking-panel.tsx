import { booking as bookingCatalog, createTranslator, type Locale } from '@marea/i18n';
import { APP_SECTION_TYPES, type Site } from '@marea/schema';
import { NotedHostedPanel } from './noted-panel.tsx';

const t = createTranslator(bookingCatalog);

interface PanelProps {
  locale: Locale;
  site: Site;
  actions: { onEnable: () => void; onDisable: () => void };
  onBack: () => void;
}

export function BookingPanel({ site, ...rest }: Readonly<PanelProps>) {
  return (
    <NotedHostedPanel
      {...rest}
      texts={t}
      site={site}
      entry={site.apps.booking}
      sectionType={APP_SECTION_TYPES.booking}
    />
  );
}
