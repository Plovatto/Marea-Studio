import { createTranslator, studio, translateError, type Locale } from '@marea/i18n';
import { fontsMissingGlyphs, hasVisibleSection, type Site } from '@marea/schema';
import { Button } from '@marea/ui';
import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import { DeleteSiteButton } from './delete-site-button.tsx';
import type {
  DeleteSite,
  Publication,
  Publish,
  PublishResult,
  Translated,
  Unpublish,
} from './publish.ts';
import { PublishEstimate } from './publish-estimate.tsx';
import { UnpublishButton } from './unpublish-button.tsx';

const t = createTranslator(studio);

function blockerOf(site: Site) {
  if (!hasVisibleSection(site)) return 'publish.no_visible_section';
  return fontsMissingGlyphs(site).length > 0 ? 'publish.font_missing_glyphs' : undefined;
}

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
  publication: Publication;
  publish: Publish;
  unpublish: Unpublish;
  deleteSite: DeleteSite;
  onDeleted: () => void;
  settle: () => Promise<number | undefined>;
  latest: () => Site;
  hold: () => () => void;
  onPublished: (translated: Translated, sent: Site) => (site: Site) => Site;
  onBusy: (busy: boolean) => void;
  runRef: RefObject<(() => void) | null>;
}

const unchanged = (site: Site) => site;

const nothing = () => undefined;

export function PublishControls(props: Readonly<PublishControlsProps>) {
  const { locale, name, site, address, publication, publish, unpublish, settle, latest } = props;
  const { deleteSite, onDeleted, hold, onPublished, onBusy, runRef } = props;
  const reasonId = useId();
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const publishButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (offline) publishButton.current?.focus();
  }, [offline]);
  const [failure, setFailure] = useState<Exclude<PublishResult, { type: 'published' }>>();
  const [live, setLive] = useState(() => ({
    ever: publication !== 'never',
    site: publication === 'published' ? site : undefined,
  }));
  const unpublished = site === live.site ? 'published' : 'changed';
  const state = live.ever ? unpublished : 'never';
  const blocker = blockerOf(site);

  const run = async () => {
    if (busy) return;
    setBusy(true);
    onBusy(true);
    setFailure(undefined);
    setOffline(false);
    let release: () => void = nothing;
    try {
      const rev = await settle();
      if (rev !== undefined) {
        release = hold();
        const sent = latest();
        const result = await publish(rev);
        if (result.type === 'published') {
          const adopt = result.translated ? onPublished(result.translated, sent) : unchanged;
          setLive({ ever: true, site: adopt(sent) });
        } else setFailure(result);
      }
    } finally {
      release();
      setBusy(false);
      onBusy(false);
    }
  };

  useEffect(() => {
    runRef.current = () => void run();
  });

  const takeDown = async () => {
    setBusy(true);
    setFailure(undefined);
    const result = await unpublish();
    if (result.type === 'unpublished') {
      setLive({ ever: false, site: undefined });
      setOffline(true);
    } else setFailure(result);
    setBusy(false);
  };

  const remove = async (confirmation: string) => {
    setBusy(true);
    setFailure(undefined);
    const result = await deleteSite(confirmation);
    if (result.type === 'deleted') {
      setDeleted(true);
      onDeleted();
    } else {
      setFailure(result);
      setBusy(false);
    }
  };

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
      {live.ever ? (
        <a
          href={`https://${address}`}
          target="_blank"
          rel="noreferrer"
          className="max-w-56 truncate underline"
        >
          {address}
        </a>
      ) : null}
      {live.ever ? <UnpublishButton locale={locale} busy={busy} onConfirm={takeDown} /> : null}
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
        size="sm"
        disabled={busy || blocker !== undefined}
        aria-describedby={blocker ? reasonId : undefined}
        onClick={() => void run()}
      >
        {t(locale, busy ? 'publishing' : 'publish')}
      </Button>
    </div>
  );
}
