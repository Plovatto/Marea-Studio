import { fontsMissingGlyphs, hasVisibleSection, type Site } from '@marea/schema';
import { useEffect, useState, type RefObject } from 'react';
import type {
  DeleteSite,
  Publication,
  Publish,
  PublishResult,
  Translated,
  Unpublish,
} from './publish.ts';

function blockerOf(site: Site) {
  if (!hasVisibleSection(site)) return 'publish.no_visible_section' as const;
  return fontsMissingGlyphs(site).length > 0 ? ('publish.font_missing_glyphs' as const) : undefined;
}

export interface PublishStateInput {
  site: Site;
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

export function usePublishState(input: PublishStateInput) {
  const { site, publication, publish, unpublish, deleteSite, onDeleted, settle, latest } = input;
  const { hold, onPublished, onBusy, runRef } = input;
  const [busy, setBusy] = useState(false);
  const [subscribersWarning, setSubscribersWarning] = useState(false);
  const [offline, setOffline] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [failure, setFailure] = useState<Exclude<PublishResult, { type: 'published' }>>();
  const [live, setLive] = useState(() => ({
    ever: publication !== 'never',
    site: publication === 'published' ? site : undefined,
  }));
  const unpublished = site === live.site ? 'published' : 'changed';
  const state: 'never' | 'changed' | 'published' = live.ever ? unpublished : 'never';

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

  const remove = async (confirmation: string, acknowledgeSubscribers: boolean) => {
    setBusy(true);
    setFailure(undefined);
    const result = await deleteSite(confirmation, acknowledgeSubscribers);
    if (result.type === 'deleted') {
      setSubscribersWarning(false);
      setDeleted(true);
      onDeleted();
    } else {
      if (result.type === 'refused' && result.error === 'delete.live_subscribers') {
        setSubscribersWarning(true);
      }
      setFailure(result);
      setBusy(false);
    }
  };

  const cancelDelete = () => {
    setSubscribersWarning(false);
  };

  return {
    busy,
    offline,
    deleted,
    failure,
    ever: live.ever,
    state,
    blocker: blockerOf(site),
    run,
    takeDown,
    remove,
    subscribersWarning,
    cancelDelete,
  };
}

export type PublishState = ReturnType<typeof usePublishState>;
