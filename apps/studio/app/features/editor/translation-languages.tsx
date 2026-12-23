import {
  createTranslator,
  LOCALE_NAMES,
  translateError,
  translation,
  type Locale,
} from '@marea/i18n';
import type { Language, Site } from '@marea/schema';
import { Button } from '@marea/ui';
import { useState } from 'react';
import type { Translated } from './publish.ts';
import {
  estimateTranslation,
  fieldRows,
  languageProgress,
  totalOf,
  type LanguageProgress,
} from './translation-model.ts';
import { TranslationReview, type ReviewActions } from './translation-review.tsx';

const t = createTranslator(translation);

const STATE_LABELS = {
  complete: 'stateComplete',
  public: 'statePublic',
  offline: 'stateOffline',
  pending: 'statePending',
} as const;

export interface LanguageActions extends ReviewActions {
  onPreview: (language: Language | null) => void;
  onRetry: () => void;
}

interface ListProps {
  locale: Locale;
  site: Site;
  statuses: Translated['languages'] | undefined;
  publishing: boolean;
  previewing: Language | null;
  actions: LanguageActions;
}

interface RowProps extends Omit<ListProps, 'statuses'> {
  progress: LanguageProgress;
  status: Translated['languages'][Language];
  reviewing: boolean;
  onReview: () => void;
}

function stateKey(progress: LanguageProgress, status: RowProps['status']) {
  if (status) return STATE_LABELS[status.state];
  return progress.total > 0 && progress.done === progress.total
    ? STATE_LABELS.complete
    : STATE_LABELS.pending;
}

function LanguageRow(props: Readonly<RowProps>) {
  const { locale, site, progress, status, publishing, previewing, reviewing, actions } = props;
  const { language, done, total, stale } = progress;
  const name = LOCALE_NAMES[language];
  const offline = status?.state === 'offline';
  const waiting = offline || status?.state === 'pending';
  return (
    <li className="grid gap-2 rounded-lg border-2 border-ink p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">{name}</span>
        <span>{t(locale, stateKey(progress, status))}</span>
      </div>
      <p>{t(locale, 'progress', { done, total })}</p>
      {stale > 0 ? <p>{t(locale, 'staleCount', { count: stale })}</p> : null}
      {waiting ? (
        <div role="alert" className="grid gap-2 rounded-lg border border-ink p-2">
          <p>{t(locale, offline ? 'offlineNotice' : 'pendingNotice')}</p>
          <p>
            {t(locale, 'reason', {
              reason: translateError(locale, status.reason ?? 'translation.language_incomplete'),
            })}
          </p>
          <Button size="sm" disabled={publishing} onClick={actions.onRetry}>
            {t(locale, 'retry')}
          </Button>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            actions.onPreview(previewing === language ? null : language);
          }}
        >
          {t(locale, previewing === language ? 'previewBack' : 'preview')}
          <span className="sr-only"> {name}</span>
        </Button>
        <Button size="sm" variant="secondary" aria-expanded={reviewing} onClick={props.onReview}>
          {t(locale, reviewing ? 'reviewClose' : 'review')}
          <span className="sr-only"> {name}</span>
        </Button>
      </div>
      {reviewing ? (
        <TranslationReview
          locale={locale}
          language={language}
          rows={fieldRows(site, language)}
          actions={actions}
        />
      ) : null}
    </li>
  );
}

function Estimate({ locale, site }: Readonly<Pick<ListProps, 'locale' | 'site'>>) {
  const estimates = estimateTranslation(site);
  const { chars } = totalOf(estimates);
  return (
    <section aria-label={t(locale, 'estimateTitle')} className="grid gap-1">
      <h4 className="font-semibold">{t(locale, 'estimateTitle')}</h4>
      {chars === 0 ? (
        <p>{t(locale, 'estimateNone')}</p>
      ) : (
        estimates
          .filter((estimate) => estimate.chars > 0)
          .map(({ language, chars: count, credits }) => (
            <p key={language}>
              {t(locale, 'estimateLine', {
                language: LOCALE_NAMES[language],
                chars: count,
                credits,
              })}
            </p>
          ))
      )}
    </section>
  );
}

export function TranslationLanguages(props: Readonly<ListProps>) {
  const { locale, site, statuses } = props;
  const [reviewing, setReviewing] = useState<Language | null>(null);
  return (
    <div className="grid gap-3">
      <h4 className="font-semibold">{t(locale, 'progressTitle')}</h4>
      <ul className="grid gap-2">
        {languageProgress(site).map((progress) => (
          <LanguageRow
            key={progress.language}
            {...props}
            progress={progress}
            status={statuses?.[progress.language]}
            reviewing={reviewing === progress.language}
            onReview={() => {
              setReviewing(reviewing === progress.language ? null : progress.language);
            }}
          />
        ))}
      </ul>
      <Estimate locale={locale} site={site} />
    </div>
  );
}
