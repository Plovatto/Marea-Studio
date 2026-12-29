import type { LocationSettings } from '@marea/apps-kit';
import { createTranslator, location as locationCatalog, type Locale } from '@marea/i18n';
import {
  APP_SECTION_TYPES,
  cleanTypedPhone,
  LIMITS,
  locationConfigSchema,
  type LocationConfig,
  type Site,
} from '@marea/schema';
import { AppSettings, HostedAppFrame } from '../shared/app-frame.tsx';
import { DraftText } from '../shared/draft-text.tsx';

const t = createTranslator(locationCatalog);

interface LocationActions {
  onEnable: () => void;
  onDisable: () => void;
  onConfig: (settings: LocationSettings, editing?: string) => void;
  onDone: () => void;
}

const settingsOf = ({ address, hours, phone }: LocationConfig): LocationSettings => ({
  address,
  hours,
  phone,
});

interface SettingsProps {
  locale: Locale;
  config: LocationConfig;
  hostName: string | undefined;
  actions: LocationActions;
}

function LocationSettingsForm({ locale, config, hostName, actions }: Readonly<SettingsProps>) {
  const { onConfig, onDone } = actions;
  const current = settingsOf(config);
  const phoneLimits = { min: LIMITS.locationPhoneMin, max: LIMITS.locationPhoneMax };
  return (
    <AppSettings locale={locale} title={t(locale, 'settings')} hostName={hostName}>
      <DraftText
        rule={locationConfigSchema.shape.address}
        multiline={false}
        label={t(locale, 'addressLabel')}
        hint={t(locale, 'addressHint', { max: LIMITS.locationAddress })}
        error={t(locale, 'textInvalid', { max: LIMITS.locationAddress })}
        value={config.address}
        onCommit={(address) => {
          onConfig({ ...current, address }, 'location:address');
        }}
        onDone={onDone}
      />
      {config.address === '' ? (
        <p role="status" className="text-muted">
          {t(locale, 'noAddress')}
        </p>
      ) : null}
      <DraftText
        rule={locationConfigSchema.shape.hours}
        multiline
        label={t(locale, 'hoursLabel')}
        hint={t(locale, 'hoursHint', {
          max: LIMITS.locationHours,
          lines: LIMITS.locationHoursLines,
        })}
        error={t(locale, 'hoursInvalid', {
          max: LIMITS.locationHours,
          lines: LIMITS.locationHoursLines,
        })}
        value={config.hours}
        onCommit={(hours) => {
          onConfig({ ...current, hours }, 'location:hours');
        }}
        onDone={onDone}
      />
      <DraftText
        rule={locationConfigSchema.shape.phone}
        multiline={false}
        label={t(locale, 'phoneLabel')}
        hint={t(locale, 'phoneHint', phoneLimits)}
        error={t(locale, 'phoneInvalid', phoneLimits)}
        value={config.phone}
        normalize={cleanTypedPhone}
        onCommit={(phone) => {
          onConfig({ ...current, phone }, 'location:phone');
        }}
        onDone={onDone}
      />
      {config.address === '' && config.hours === '' && config.phone === '' ? (
        <p role="status" className="text-muted">
          {t(locale, 'empty')}
        </p>
      ) : null}
    </AppSettings>
  );
}

interface PanelProps {
  locale: Locale;
  site: Site;
  actions: LocationActions;
  onBack: () => void;
}

export function LocationPanel({ locale, site, actions, onBack }: Readonly<PanelProps>) {
  return (
    <HostedAppFrame
      locale={locale}
      texts={t}
      site={site}
      entry={site.apps.location}
      sectionType={APP_SECTION_TYPES.location}
      actions={actions}
      onBack={onBack}
    >
      {(config, hostName) => (
        <LocationSettingsForm
          locale={locale}
          config={config}
          hostName={hostName}
          actions={actions}
        />
      )}
    </HostedAppFrame>
  );
}
