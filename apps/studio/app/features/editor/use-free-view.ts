import { useState } from 'react';
import { flushSync } from 'react-dom';
import type { EditorCore } from './editor-core.ts';
import { INSPECTOR_TAB, useFreeActions, type FreeTab } from './free/index.ts';
import type { EditorStore } from './shared/index.ts';

interface FreeViewOptions {
  core: EditorCore;
  store: EditorStore;
  unpickPart: () => void;
  openSettings: () => void;
}

export function useFreeView({ core, store, unpickPart, openSettings }: Readonly<FreeViewOptions>) {
  const { locale, site, selectedId, change, select, announce, flash, frame, upload } = core;
  const freeActions = useFreeActions({
    locale,
    site,
    selectedId,
    change,
    select,
    announce,
    flash,
    frame,
    unpickPart,
    upload,
    latest: () => store.getState(),
  });
  const { element, picked } = freeActions;
  const key = picked ? `${picked.sectionId}.${picked.id}` : '';
  const [tabFor, setTabFor] = useState<{ key: string; tab: FreeTab }>({
    key: '',
    tab: 'element',
  });
  const tab = tabFor.key === key ? tabFor.tab : 'element';

  const showTab = (next: FreeTab) => {
    flushSync(() => {
      setTabFor({ key, tab: next });
    });
  };

  const free = {
    ...freeActions,
    onStyle: () => {
      showTab('element');
      document.querySelector<HTMLElement>(INSPECTOR_TAB)?.focus();
      openSettings();
    },
    onAnimate: () => {
      showTab('animation');
      openSettings();
    },
  };

  return { free, element, picked, key, tab, showTab };
}

export type FreeView = ReturnType<typeof useFreeView>;
