import { chrome, createTranslator, studio, translateError, type Locale } from '@marea/i18n';
import type { Site } from '@marea/schema';
import { Button } from '@marea/ui';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { DeleteSiteButton } from './delete-site-button.tsx';
import { MoreMenu } from './more-menu.tsx';
import { PublishEstimate } from './publish-estimate.tsx';
import { UnpublishButton } from './unpublish-button.tsx';
import type { PublishState } from './use-publish-state.ts';

const t = createTranslator(studio);
const tChrome = createTranslator(chrome);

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
  compact?: boolean | undefined;
  extra?: ReactNode;
}

function Notices({ locale, controls }: Readonly<{ locale: Locale; controls: PublishState }>) {
  const { offline, deleted, failure } = controls;
  return (
    <>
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
    </>
  );
}

function SiteActions({
  locale,
  name,
  address,
  controls,
}: Readonly<{ locale: Locale; name: string; address: string; controls: PublishState }>) {
  const { busy, deleted, ever, takeDown, remove } = controls;
  return (
    <>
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
          subscribersWarning={
            controls.failure?.type === 'refused' &&
            controls.failure.error === 'delete.live_subscribers'
          }
          onConfirm={remove}
        />
      )}
    </>
  );
}

export function PublishControls({
  locale,
  name,
  site,
  address,
  controls,
  compact = false,
  extra,
}: Readonly<PublishControlsProps>) {
  const { busy, offline, state, blocker, run } = controls;
  const reasonId = useId();
  const publishButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (offline) publishButton.current?.focus();
  }, [offline]);

  const stateText = blocker ? null : (
    <p
      title={t(locale, STATE_KEYS[state])}
      className={compact ? 'max-w-20 truncate text-xs' : undefined}
    >
      {t(locale, STATE_KEYS[state])}
    </p>
  );
  const fullState = blocker ? null : (
    <p>{tChrome(locale, 'stateIn', { state: t(locale, STATE_KEYS[state]) })}</p>
  );
  const secondary = (
    <>
      {extra}
      <PublishEstimate locale={locale} site={site} />
      {compact ? fullState : stateText}
      <SiteActions locale={locale} name={name} address={address} controls={controls} />
    </>
  );

  return (
    <div
      className={`flex min-w-0 flex-wrap items-center justify-end gap-y-1 text-sm ${compact ? 'gap-x-1.5' : 'gap-x-3'}`}
    >
      <Notices locale={locale} controls={controls} />
      {blocker ? <p id={reasonId}>{translateError(locale, blocker)}</p> : null}
      {compact ? stateText : null}
      {compact ? <MoreMenu locale={locale}>{secondary}</MoreMenu> : secondary}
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
