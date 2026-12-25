import { apps as appsCatalog, createTranslator, type Locale } from '@marea/i18n';
import { LIMITS, type Site } from '@marea/schema';
import { Button, Switch } from '@marea/ui';
import type { ReactNode } from 'react';

const t = createTranslator(appsCatalog);

const STEPS = ['step1', 'step2', 'step3'] as const;

type AppTexts = (locale: Locale, key: 'name' | 'summary' | (typeof STEPS)[number]) => string;

interface AppFrameProps<Config> {
  locale: Locale;
  texts: AppTexts;
  entry: { enabled: boolean; config: Config } | undefined;
  actions: { onEnable: () => void; onDisable: () => void };
  onBack: () => void;
  blocked?: string | undefined;
  note?: string | undefined;
  children: (config: Config) => ReactNode;
}

export function AppFrame<Config>({
  locale,
  texts,
  entry,
  actions,
  onBack,
  blocked,
  note,
  children,
}: Readonly<AppFrameProps<Config>>) {
  return (
    <div className="grid gap-3 text-sm">
      <Button variant="secondary" onClick={onBack}>
        {t(locale, 'back')}
      </Button>
      <h3 className="text-base font-semibold">{texts(locale, 'name')}</h3>
      <p className="text-muted">{texts(locale, 'summary')}</p>
      {note === undefined ? null : (
        <p role="note" className="rounded-lg border-2 border-ink p-3">
          {note}
        </p>
      )}
      {blocked === undefined ? (
        <Switch
          label={t(locale, 'enable')}
          checked={entry?.enabled === true}
          onChange={(checked) => {
            if (checked) actions.onEnable();
            else actions.onDisable();
          }}
        />
      ) : (
        <p role="alert" className="rounded-lg border-2 border-ink p-3">
          {blocked}
        </p>
      )}
      <ol aria-label={t(locale, 'stepsLabel')} className="grid list-decimal gap-2 pl-5">
        {STEPS.map((step) => (
          <li key={step}>{texts(locale, step)}</li>
        ))}
      </ol>
      {entry?.enabled ? children(entry.config) : null}
    </div>
  );
}

export interface HostedAppFrameProps<Config extends { sectionId: string }> {
  locale: Locale;
  texts: AppTexts;
  site: Site;
  entry: { enabled: boolean; config: Config } | undefined;
  sectionType: Site['sections'][number]['type'];
  actions: { onEnable: () => void; onDisable: () => void };
  onBack: () => void;
  note?: string | undefined;
  children: (config: Config, hostName: string | undefined) => ReactNode;
}

export function HostedAppFrame<Config extends { sectionId: string }>({
  locale,
  texts,
  site,
  entry,
  sectionType,
  actions,
  onBack,
  note,
  children,
}: Readonly<HostedAppFrameProps<Config>>) {
  const hasHost = site.sections.some((section) => section.type === sectionType);
  const full = !entry && !hasHost && site.sections.length >= LIMITS.sections;
  return (
    <AppFrame
      locale={locale}
      texts={texts}
      entry={entry}
      actions={actions}
      onBack={onBack}
      blocked={full ? t(locale, 'full') : undefined}
      note={note}
    >
      {(config) =>
        children(config, site.sections.find((section) => section.id === config.sectionId)?.name)
      }
    </AppFrame>
  );
}

interface AppSettingsProps {
  locale: Locale;
  title: string;
  hostName: string | undefined;
  children: ReactNode;
}

export function AppSettings({ locale, title, hostName, children }: Readonly<AppSettingsProps>) {
  return (
    <div className="grid gap-3">
      <h4 className="font-semibold">{title}</h4>
      {hostName === undefined ? null : (
        <p className="text-muted">{t(locale, 'host', { name: hostName })}</p>
      )}
      {children}
    </div>
  );
}
