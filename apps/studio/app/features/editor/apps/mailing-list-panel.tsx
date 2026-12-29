import { newsletter as newsletterCatalog, createTranslator, type Locale } from '@marea/i18n';
import { APP_SECTION_TYPES, type Site } from '@marea/schema';
import { AppSettings, HostedAppFrame } from '../shared/app-frame.tsx';

const t = createTranslator(newsletterCatalog);

interface PanelProps {
  locale: Locale;
  site: Site;
  actions: { onEnable: () => void; onDisable: () => void };
  onBack: () => void;
}

export function MailingListPanel({ locale, site, actions, onBack }: Readonly<PanelProps>) {
  return (
    <HostedAppFrame
      locale={locale}
      texts={t}
      site={site}
      entry={site.apps.mailing_list}
      sectionType={APP_SECTION_TYPES.mailing_list}
      actions={actions}
      onBack={onBack}
      note={t(locale, 'noSend')}
    >
      {(_config, hostName) => (
        <AppSettings locale={locale} title={t(locale, 'settings')} hostName={hostName}>
          <p className="text-muted">{t(locale, 'consentHint')}</p>
        </AppSettings>
      )}
    </HostedAppFrame>
  );
}
