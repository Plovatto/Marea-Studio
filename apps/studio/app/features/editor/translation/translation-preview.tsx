import { renderSite } from '@marea/blocks';
import {
  createTranslator,
  LOCALE_NAMES,
  translateError,
  translation,
  type Locale,
} from '@marea/i18n';
import { translatedSite, type Language, type Site } from '@marea/schema';
import { Button } from '@marea/ui';
import { useMemo } from 'react';
import { useSiteMessagesStatus } from '../../../i18n/use-site-messages-status.ts';

const t = createTranslator(translation);

interface PreviewProps {
  locale: Locale;
  site: Site;
  language: Language;
  width: number;
  onBack: () => void;
}

export function TranslationPreview({
  locale,
  site,
  language,
  width,
  onBack,
}: Readonly<PreviewProps>) {
  const messages = useSiteMessagesStatus(language);
  const drawn = messages === 'ready' ? language : site.i18n.main;
  const page = useMemo(
    () =>
      messages === 'loading'
        ? null
        : renderSite(translatedSite(site, language), drawn, undefined, undefined, true),
    [site, language, messages, drawn],
  );
  return (
    <section
      aria-label={t(locale, 'previewing', { language: LOCALE_NAMES[language] })}
      className="relative flex min-h-0 flex-1 flex-col"
    >
      <div className="flex flex-wrap items-center gap-3 border-b border-line bg-surface p-3 text-sm">
        <p role="status" className="flex-1">
          {t(locale, 'previewing', { language: LOCALE_NAMES[language] })}
        </p>
        {messages === 'failed' && <p role="alert">{translateError(locale, 'error.unexpected')}</p>}
        <Button size="sm" onClick={onBack}>
          {t(locale, 'previewBack')}
        </Button>
      </div>
      <div className="flex min-h-0 flex-1 overflow-auto bg-cv px-6 pt-[26px] pb-[130px] [&_.mb-dock]:-bottom-[130px]!">
        <div
          data-testid="translation-preview"
          className="relative mx-auto flex-none self-start overflow-clip rounded-2xl bg-surface"
          style={{ width }}
          onClickCapture={(event) => {
            event.preventDefault();
          }}
          onSubmitCapture={(event) => {
            event.preventDefault();
          }}
        >
          {page}
        </div>
      </div>
    </section>
  );
}
