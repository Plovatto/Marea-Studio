import {
  dropTranslation,
  markStillValid,
  reviewAll,
  setTranslationConfig,
  setTranslationText,
} from '@marea/apps-kit';
import type { Language, Site } from '@marea/schema';
import { useRef, useState } from 'react';
import { useStableHandlers } from '../shared/index.ts';
import type { TranslationState, TranslationTools } from './apps-panel.tsx';
import type { Translated } from '../publish/index.ts';
import type { EditorStore } from '../shared/index.ts';
import { adoptTranslations } from '../translation/index.ts';

type Change = (operation: (site: Site) => Site) => boolean;

interface TranslationOptions {
  store: EditorStore;
  site: Site;
  change: Change;
  adopt: (rev: number, apply: (site: Site) => Site) => Site | undefined;
}

export function useTranslation({ store, site, change, adopt }: Readonly<TranslationOptions>) {
  const [statuses, setStatuses] = useState<Translated['languages']>();
  const [publishing, setPublishing] = useState(false);
  const [preview, setPreview] = useState<Language | null>(null);
  const runRef = useRef<(() => void) | null>(null);
  const targets = site.apps.translation?.enabled ? site.apps.translation.config.languages : [];
  const previewing = preview !== null && targets.includes(preview) ? preview : null;

  const tools = useStableHandlers<TranslationTools>({
    onConfig: (config) => {
      change((current) => setTranslationConfig(current, config));
    },
    onEdit: (language, id, text) => {
      change((current) => setTranslationText(current, language, id, text));
    },
    onStillValid: (language, id) => {
      change((current) => markStillValid(current, language, id));
    },
    onDiscard: (language, id) => {
      change((current) => dropTranslation(current, language, id));
    },
    onReviewAll: (language) => {
      change((current) => reviewAll(current, language));
    },
    onPreview: setPreview,
    onRetry: () => {
      runRef.current?.();
    },
  });

  const onPublished = (translated: Translated, sent: Site) => {
    const apply = adoptTranslations(translated.translations, sent);
    const latest = adopt(translated.rev, apply);
    if (latest) store.getState().adopt(latest, apply);
    setStatuses(translated.languages);
    return apply;
  };

  const state: TranslationState = { statuses, publishing, previewing, tools };
  const back = () => {
    setPreview(null);
  };
  return { state, previewing, onPublished, onBusy: setPublishing, runRef, back };
}
