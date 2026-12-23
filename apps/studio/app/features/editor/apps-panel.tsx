import { APPS, type PlansSettings, type SiteWideConfig } from '@marea/apps-kit';
import {
  apps as appsCatalog,
  createTranslator,
  translation as translationCatalog,
  whatsapp as whatsappCatalog,
  type Locale,
} from '@marea/i18n';
import {
  APP_IDS,
  LIMITS,
  planFitsApp,
  type AppId,
  type HostedAppId,
  type Language,
  type Site,
} from '@marea/schema';
import { Button, Switch } from '@marea/ui';
import { useState } from 'react';
import { PlansSettingsForm } from './plans-settings.tsx';
import type { Translated } from './publish.ts';
import { TranslationPanel, type TranslationActions } from './translation-panel.tsx';
import { WhatsappPanel } from './whatsapp-panel.tsx';

const t = createTranslator(appsCatalog);
const tTranslation = createTranslator(translationCatalog);
const tWhatsapp = createTranslator(whatsappCatalog);

export type TranslationTools = Omit<TranslationActions, 'onEnable' | 'onDisable'>;

export interface TranslationState {
  statuses: Translated['languages'] | undefined;
  publishing: boolean;
  previewing: Language | null;
  tools: TranslationTools;
}

const STEPS = ['1', '2', '3'] as const;

interface AppsPanelProps {
  locale: Locale;
  site: Site;
  siteId: string;
  onEnable: (app: AppId) => void;
  onDisable: (app: AppId) => void;
  onPlansChange: (settings: PlansSettings) => void;
  onSiteWideChange: (config: SiteWideConfig, editing?: string) => void;
  onEditDone: () => void;
  translation: TranslationState;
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

function cardOf(locale: Locale, app: AppId) {
  if (app === 'translation') {
    return { name: tTranslation(locale, 'name'), summary: tTranslation(locale, 'summary') };
  }
  if (app === 'whatsapp') {
    return { name: tWhatsapp(locale, 'name'), summary: tWhatsapp(locale, 'summary') };
  }
  return { name: t(locale, `${app}Name`), summary: t(locale, `${app}Summary`) };
}

export function AppsPanel(props: Readonly<AppsPanelProps>) {
  const { locale, site, translation } = props;
  const [open, setOpen] = useState<AppId | null>(null);

  if (open === 'translation') {
    return (
      <TranslationPanel
        locale={locale}
        site={site}
        statuses={translation.statuses}
        publishing={translation.publishing}
        previewing={translation.previewing}
        actions={{
          ...translation.tools,
          onEnable: () => {
            props.onEnable('translation');
          },
          onDisable: () => {
            props.onDisable('translation');
          },
        }}
        onBack={() => {
          setOpen(null);
        }}
      />
    );
  }
  if (open === 'whatsapp') {
    return (
      <WhatsappPanel
        locale={locale}
        entry={site.apps.whatsapp}
        actions={{
          onEnable: () => {
            props.onEnable('whatsapp');
          },
          onDisable: () => {
            props.onDisable('whatsapp');
          },
          onConfig: props.onSiteWideChange,
          onDone: props.onEditDone,
        }}
        onBack={() => {
          setOpen(null);
        }}
      />
    );
  }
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
      {APP_IDS.map((app) => (
        <li key={app} className="grid gap-2 rounded-lg border-2 border-ink p-3">
          <span className="font-semibold">{cardOf(locale, app).name}</span>
          <span className="text-muted">{cardOf(locale, app).summary}</span>
          <span className="flex items-center justify-between gap-2">
            <span>{t(locale, site.apps[app]?.enabled ? 'on' : 'off')}</span>
            <Button
              aria-label={`${t(locale, 'open')}: ${cardOf(locale, app).name}`}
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
