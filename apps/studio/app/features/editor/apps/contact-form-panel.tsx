import type { ContactFormSettings } from '@marea/apps-kit';
import { contact as contactCatalog, createTranslator, type Locale } from '@marea/i18n';
import { APP_SECTION_TYPES, type ContactFormConfig, type Site } from '@marea/schema';
import { Switch } from '@marea/ui';
import { AppSettings, HostedAppFrame } from '../shared/app-frame.tsx';

const t = createTranslator(contactCatalog);

interface ContactFormActions {
  onEnable: () => void;
  onDisable: () => void;
  onConfig: (settings: ContactFormSettings) => void;
}

interface SettingsProps {
  locale: Locale;
  config: ContactFormConfig;
  hostName: string | undefined;
  onConfig: (settings: ContactFormSettings) => void;
}

function ContactFormSettingsForm({ locale, config, hostName, onConfig }: Readonly<SettingsProps>) {
  return (
    <AppSettings locale={locale} title={t(locale, 'settings')} hostName={hostName}>
      <Switch
        label={t(locale, 'notifyLabel')}
        checked={config.notify}
        onChange={(notify) => {
          onConfig({ notify });
        }}
      />
      <p className="text-muted">{t(locale, 'notifyHint')}</p>
    </AppSettings>
  );
}

interface PanelProps {
  locale: Locale;
  site: Site;
  actions: ContactFormActions;
  onBack: () => void;
}

export function ContactFormPanel({ locale, site, actions, onBack }: Readonly<PanelProps>) {
  return (
    <HostedAppFrame
      locale={locale}
      texts={t}
      site={site}
      entry={site.apps.contact_form}
      sectionType={APP_SECTION_TYPES.contact_form}
      actions={actions}
      onBack={onBack}
      note={t(locale, 'notSent')}
    >
      {(config, hostName) => (
        <ContactFormSettingsForm
          locale={locale}
          config={config}
          hostName={hostName}
          onConfig={actions.onConfig}
        />
      )}
    </HostedAppFrame>
  );
}
