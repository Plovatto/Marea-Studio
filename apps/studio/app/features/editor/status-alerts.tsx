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
}

function ReloadAlert({ locale, text }: Readonly<{ locale: Locale; text: string }>) {
  return (
    <div role="alert" className="flex items-center gap-3 rounded-lg border-2 border-ink p-3">
      <p className="flex-1 text-sm">{text}</p>
      <Button
        size="sm"
        onClick={() => {
          window.location.reload();
        }}
      >
        {t(locale, 'reload')}
      </Button>
    </div>
  );
}

export function StatusAlerts({
  locale,
  status,
  full,
  languageFailed,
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
        <ReloadAlert
          locale={locale}
          text={
            status === 'conflict'
              ? translateError(locale, 'draft.conflict')
              : t(locale, STATUS_KEYS[status])
          }
        />
      ) : null}
      {languageFailed ? (
        <ReloadAlert locale={locale} text={t(locale, 'languageLoadFailed')} />
      ) : null}
      {full ? (
        <p role="alert" className="rounded-lg border-2 border-ink p-3 text-sm">
          {t(locale, 'siteFull')}
        </p>
      ) : null}
    </div>
  );
}
