import { createTranslator, translation, type Locale } from '@marea/i18n';
import type { Language, Site, TranslationConfig } from '@marea/schema';
import { AppFrame } from '../shared/app-frame.tsx';
import type { Translated } from '../publish/index.ts';
import { TranslationLanguages, type LanguageActions } from './translation-languages.tsx';
import { TranslationSettings } from './translation-settings.tsx';

const t = createTranslator(translation);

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
  return (
    <AppFrame
      locale={locale}
      texts={t}
      entry={site.apps.translation}
      actions={actions}
      onBack={onBack}
    >
      {(config) => (
        <>
          <TranslationSettings
            locale={locale}
            main={site.i18n.main}
            config={config}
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
      )}
    </AppFrame>
  );
}
