import { booking as bookingCatalog, createTranslator, type Locale } from '@marea/i18n';
import { APP_SECTION_TYPES, type Site } from '@marea/schema';
import { HostedAppFrame } from '../shared/app-frame.tsx';
import { BookingSettingsForm, type BookingActions } from './booking-settings.tsx';

const t = createTranslator(bookingCatalog);

interface PanelProps {
  locale: Locale;
  site: Site;
  actions: BookingActions;
  onBack: () => void;
}

export function BookingPanel({ locale, site, actions, onBack }: Readonly<PanelProps>) {
  return (
    <HostedAppFrame
      locale={locale}
      texts={t}
      site={site}
      entry={site.apps.booking}
      sectionType={APP_SECTION_TYPES.booking}
      actions={actions}
      onBack={onBack}
      note={t(locale, 'note')}
    >
      {(config, hostName) => (
        <BookingSettingsForm
          locale={locale}
          language={site.i18n.main}
          config={config}
          hostName={hostName}
          actions={actions}
        />
      )}
    </HostedAppFrame>
  );
}
