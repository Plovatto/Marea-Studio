import { createTranslator, studio, translateError, type Locale } from '@marea/i18n';
import type { Site } from '@marea/schema';
import { Button } from '@marea/ui';
import { useEffect, useId, useRef } from 'react';
import { DeleteSiteButton } from './delete-site-button.tsx';
import { PublishEstimate } from './publish-estimate.tsx';
import { UnpublishButton } from './unpublish-button.tsx';
import type { PublishState } from './use-publish-state.ts';

const t = createTranslator(studio);

const STATE_KEYS = {
  never: 'neverPublished',
  changed: 'unpublishedChanges',
  published: 'publishedStatus',
} as const;

export interface PublishControlsProps {
  locale: Locale;
  name: string;
  site: Site;
  address: string;
  controls: PublishState;
}

export function PublishControls({
  locale,
  name,
  site,
  address,
  controls,
}: Readonly<PublishControlsProps>) {
  const { busy, offline, deleted, failure, ever, state, blocker, run, takeDown, remove } = controls;
  const reasonId = useId();
  const publishButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (offline) publishButton.current?.focus();
  }, [offline]);

  return (
    <div className="flex min-w-0 flex-wrap items-center justify-end gap-x-3 gap-y-1 text-sm">
      {failure ? (
        <p role="alert">
          {failure.type === 'refused'
            ? translateError(locale, failure.error, failure.params)
            : t(locale, 'signedOutNotice')}
        </p>
      ) : null}
      <p role="status">
        {deleted ? t(locale, 'deletedNotice') : null}
        {offline && !deleted ? t(locale, 'unpublishedNotice') : null}
      </p>
      <PublishEstimate locale={locale} site={site} />
      {blocker ? (
        <p id={reasonId}>{translateError(locale, blocker)}</p>
      ) : (
        <p>{t(locale, STATE_KEYS[state])}</p>
      )}
      {ever ? (
        <a
          href={`https://${address}`}
          target="_blank"
          rel="noreferrer"
          className="max-w-56 truncate underline"
        >
          {address}
        </a>
      ) : null}
      {ever ? <UnpublishButton locale={locale} busy={busy} onConfirm={takeDown} /> : null}
      {deleted ? null : (
        <DeleteSiteButton
          locale={locale}
          name={name}
          address={address}
          busy={busy}
          onConfirm={remove}
        />
      )}
      <Button
        ref={publishButton}
        data-publish
        size="bar"
        disabled={busy || blocker !== undefined}
        aria-describedby={blocker ? reasonId : undefined}
        onClick={() => void run()}
      >
        {t(locale, busy ? 'publishing' : 'publish')}
      </Button>
    </div>
  );
}
