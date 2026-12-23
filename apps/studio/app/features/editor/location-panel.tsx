import type { LocationSettings } from '@marea/apps-kit';
import {
  apps as appsCatalog,
  createTranslator,
  location as locationCatalog,
  type Locale,
} from '@marea/i18n';
import {
  cleanTypedPhone,
  LIMITS,
  locationConfigSchema,
  type LocationConfig,
  type Site,
} from '@marea/schema';
import { AppFrame } from './app-frame.tsx';
import { DraftText } from './draft-text.tsx';

const t = createTranslator(locationCatalog);
const tApps = createTranslator(appsCatalog);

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
    <div className="grid gap-3">
      <h4 className="font-semibold">{t(locale, 'settings')}</h4>
      {hostName === undefined ? null : (
        <p className="text-muted">{tApps(locale, 'host', { name: hostName })}</p>
      )}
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
    </div>
  );
}

interface PanelProps {
  locale: Locale;
  site: Site;
  actions: LocationActions;
  onBack: () => void;
}

export function LocationPanel({ locale, site, actions, onBack }: Readonly<PanelProps>) {
  const entry = site.apps.location;
  const hasHost = site.sections.some((section) => section.type === 'map');
  const blocked = !entry && !hasHost && site.sections.length >= LIMITS.sections;
  return (
    <AppFrame
      locale={locale}
      texts={t}
      entry={entry}
      actions={actions}
      onBack={onBack}
      blocked={blocked ? tApps(locale, 'full') : undefined}
    >
      {(config) => (
        <LocationSettingsForm
          locale={locale}
          config={config}
          hostName={site.sections.find((section) => section.id === config.sectionId)?.name}
          actions={actions}
        />
      )}
    </AppFrame>
  );
}
