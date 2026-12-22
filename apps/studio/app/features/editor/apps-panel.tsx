import { APPS, type PlansSettings } from '@marea/apps-kit';
import { apps as appsCatalog, createTranslator, type Locale } from '@marea/i18n';
import { HOSTED_APP_IDS, LIMITS, planFitsApp, type HostedAppId, type Site } from '@marea/schema';
import { Button, Switch } from '@marea/ui';
import { useState } from 'react';
import { PlansSettingsForm } from './plans-settings.tsx';

const t = createTranslator(appsCatalog);

const STEPS = ['1', '2', '3'] as const;

interface AppsPanelProps {
  locale: Locale;
  site: Site;
  siteId: string;
  onEnable: (app: HostedAppId) => void;
  onDisable: (app: HostedAppId) => void;
  onPlansChange: (settings: PlansSettings) => void;
}

interface DetailProps extends AppsPanelProps {
  app: HostedAppId;
  onBack: () => void;
}

function AppDetail({
  locale,
  site,
  siteId,
  app,
  onEnable,
  onDisable,
  onPlansChange,
  onBack,
}: Readonly<DetailProps>) {
  const entry = site.apps[app];
  const host = site.sections.find((section) => section.id === entry?.config.sectionId);
  const hasHost = site.sections.some((section) => section.type === APPS[app].sectionType);
  const blocked = !entry && !hasHost && site.sections.length >= LIMITS.sections;

  return (
    <div className="grid gap-3 text-sm">
      <Button variant="secondary" onClick={onBack}>
        {t(locale, 'back')}
      </Button>
      <h3 className="text-base font-semibold">{t(locale, `${app}Name`)}</h3>
      <p className="text-muted">{t(locale, `${app}Summary`)}</p>
      {blocked ? (
        <p role="alert" className="rounded-lg border-2 border-ink p-3">
          {t(locale, 'full')}
        </p>
      ) : (
        <Switch
          label={t(locale, 'enable')}
          checked={entry?.enabled === true}
          onChange={(checked) => {
            if (checked) onEnable(app);
            else onDisable(app);
          }}
        />
      )}
      {host ? <p className="text-muted">{t(locale, 'host', { name: host.name })}</p> : null}
      {entry?.enabled && host?.type === 'pricing' && !host.items.every(planFitsApp) ? (
        <p role="alert" className="rounded-lg border-2 border-ink p-3">
          {t(locale, 'plansNeedsPrice')}
        </p>
      ) : null}
      <ol aria-label={t(locale, 'stepsLabel')} className="grid list-decimal gap-2 pl-5">
        {STEPS.map((step) => (
          <li key={step}>
            {t(locale, `${app}Step${step}`)}
            {step === '2' ? <span className="text-muted"> ({t(locale, 'soon')})</span> : null}
          </li>
        ))}
      </ol>
      {entry?.enabled ? (
        <PlansSettingsForm locale={locale} config={entry.config} onChange={onPlansChange} />
      ) : null}
      {entry?.enabled ? (
        <a href={`/editar/${siteId}/asaas`} className="underline">
          {t(locale, 'asaasOpen')}
        </a>
      ) : null}
    </div>
  );
}

export function AppsPanel(props: Readonly<AppsPanelProps>) {
  const { locale, site } = props;
  const [open, setOpen] = useState<HostedAppId | null>(null);

  if (open) {
    return (
      <AppDetail
        {...props}
        app={open}
        onBack={() => {
          setOpen(null);
        }}
      />
    );
  }
  return (
    <ul className="grid gap-2 text-sm">
      {HOSTED_APP_IDS.map((app) => (
        <li key={app} className="grid gap-2 rounded-lg border-2 border-ink p-3">
          <span className="font-semibold">{t(locale, `${app}Name`)}</span>
          <span className="text-muted">{t(locale, `${app}Summary`)}</span>
          <span className="flex items-center justify-between gap-2">
            <span>{t(locale, site.apps[app]?.enabled ? 'on' : 'off')}</span>
            <Button
              onClick={() => {
                setOpen(app);
              }}
            >
              {t(locale, 'open')}
            </Button>
          </span>
        </li>
      ))}
    </ul>
  );
}
