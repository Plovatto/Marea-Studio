import { apps as appsCatalog, createTranslator, translation, type Locale } from '@marea/i18n';
import type { Language, Site, TranslationConfig } from '@marea/schema';
import { Button, Switch } from '@marea/ui';
import type { Translated } from './publish.ts';
import { TranslationLanguages, type LanguageActions } from './translation-languages.tsx';
import { TranslationSettings } from './translation-settings.tsx';

const t = createTranslator(translation);
const tApps = createTranslator(appsCatalog);

const STEPS = ['1', '2', '3'] as const;

export interface TranslationActions extends LanguageActions {
  onEnable: () => void;
  onDisable: () => void;
  onConfig: (config: TranslationConfig) => void;
}

interface PanelProps {
  locale: Locale;
  site: Site;
  statuses: Translated['languages'] | undefined;
  publishing: boolean;
  previewing: Language | null;
  actions: TranslationActions;
  onBack: () => void;
}

export function TranslationPanel(props: Readonly<PanelProps>) {
  const { locale, site, statuses, publishing, previewing, actions, onBack } = props;
  const entry = site.apps.translation;
  return (
    <div className="grid gap-3 text-sm">
      <Button variant="secondary" onClick={onBack}>
        {tApps(locale, 'back')}
      </Button>
      <h3 className="text-base font-semibold">{t(locale, 'name')}</h3>
      <p className="text-muted">{t(locale, 'summary')}</p>
      <Switch
        label={tApps(locale, 'enable')}
        checked={entry?.enabled === true}
        onChange={(checked) => {
          if (checked) actions.onEnable();
          else actions.onDisable();
        }}
      />
      <ol aria-label={tApps(locale, 'stepsLabel')} className="grid list-decimal gap-2 pl-5">
        {STEPS.map((step) => (
          <li key={step}>{t(locale, `step${step}`)}</li>
        ))}
      </ol>
      {entry?.enabled ? (
        <>
          <TranslationSettings
            locale={locale}
            main={site.i18n.main}
            config={entry.config}
            onChange={actions.onConfig}
          />
          <TranslationLanguages
            locale={locale}
            site={site}
            statuses={statuses}
            publishing={publishing}
            previewing={previewing}
            actions={actions}
          />
        </>
      ) : null}
    </div>
  );
}
