import { apps as appsCatalog, createTranslator, type Locale } from '@marea/i18n';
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
  children: (config: Config) => ReactNode;
}

export function AppFrame<Config>({
  locale,
  texts,
  entry,
  actions,
  onBack,
  blocked,
  children,
}: Readonly<AppFrameProps<Config>>) {
  return (
    <div className="grid gap-3 text-sm">
      <Button variant="secondary" onClick={onBack}>
        {t(locale, 'back')}
      </Button>
      <h3 className="text-base font-semibold">{texts(locale, 'name')}</h3>
      <p className="text-muted">{texts(locale, 'summary')}</p>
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
