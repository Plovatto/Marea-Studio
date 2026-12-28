import { createTranslator, studio, translateError, type Locale } from '@marea/i18n';
import { Button } from '@marea/ui';
import type { SaveStatus } from './autosave.ts';

const t = createTranslator(studio);

const STATUS_KEYS = {
  saved: 'saved',
  unsaved: 'unsaved',
  saving: 'saving',
  offline: 'offline',
  failed: 'saveFailed',
  signedOut: 'signedOutNotice',
} as const;

export const statusText = (locale: Locale, status: SaveStatus) =>
  status === 'conflict' ? null : t(locale, STATUS_KEYS[status]);

interface StatusAlertsProps {
  locale: Locale;
  status: SaveStatus;
  full: boolean;
  languageFailed: boolean;
  onRetryLanguage: () => void;
}

export function StatusAlerts({
  locale,
  status,
  full,
  languageFailed,
  onRetryLanguage,
}: Readonly<StatusAlertsProps>) {
  const broken = status === 'conflict' || status === 'failed' || status === 'signedOut';
  return (
    <div
      className={
        broken || full || languageFailed
          ? 'grid gap-2 border-b border-line bg-surface p-3'
          : 'hidden'
      }
    >
      {broken ? (
        <div role="alert" className="flex items-center gap-3 rounded-lg border-2 border-ink p-3">
          <p className="flex-1 text-sm">
            {status === 'conflict'
              ? translateError(locale, 'draft.conflict')
              : t(locale, STATUS_KEYS[status])}
          </p>
          <Button
            size="sm"
            onClick={() => {
              window.location.reload();
            }}
          >
            {t(locale, 'reload')}
          </Button>
        </div>
      ) : null}
      {languageFailed ? (
        <div role="alert" className="flex items-center gap-3 rounded-lg border-2 border-ink p-3">
          <p className="flex-1 text-sm">{t(locale, 'languageLoadFailed')}</p>
          <Button size="sm" onClick={onRetryLanguage}>
            {t(locale, 'languageLoadRetry')}
          </Button>
        </div>
      ) : null}
      {full ? (
        <p role="alert" className="rounded-lg border-2 border-ink p-3 text-sm">
          {t(locale, 'siteFull')}
        </p>
      ) : null}
    </div>
  );
}
