import { useRef, useState } from 'react';
import { useStore } from 'zustand';
import { useTranslation } from './apps/index.ts';
import { useAssistant } from './assistant/index.ts';
import type { EditorCore, EditorProps } from './editor-core.ts';
import { usePublishState } from './publish/index.ts';
import { createEditorStore, useAutosave, useToast } from './shared/index.ts';
import { siteMessagesReady, useSiteMessages } from './use-site-messages.ts';

export function useEditorSession(props: Readonly<EditorProps>) {
  const { locale, site: initial, rev, send, siteId, upload } = props;
  const [store] = useState(() => createEditorStore(initial, siteMessagesReady));
  const { site, selectedId, full, change, endEdit, cancelEdit, select } = useStore(store);
  const history = useStore(store.temporal);
  const { status, settle, hold, adopt } = useAutosave(store, rev, send);
  const translating = useTranslation({ store, site, change, adopt });
  const messages = useSiteMessages(site.i18n);
  const publishState = usePublishState({
    site,
    publication: props.publication,
    publish: props.publish,
    unpublish: props.unpublish,
    deleteSite: props.deleteSite,
    onDeleted: props.onDeleted,
    settle,
    latest: () => store.getState().site,
    hold,
    onPublished: translating.onPublished,
    onBusy: translating.onBusy,
    runRef: translating.runRef,
  });
  const [announcement, announce] = useState('');
  const ai = useAssistant({
    store,
    locale,
    siteId,
    usage: props.aiUsage,
    send: props.assist,
    settle,
    announce,
  });
  const toast = useToast();
  const frame = useRef<HTMLDivElement>(null);
  const core: EditorCore = {
    locale,
    site,
    siteId,
    selectedId,
    change,
    endEdit,
    cancelEdit,
    select,
    announce,
    flash: toast.flash,
    upload,
    frame,
  };

  return {
    core,
    store,
    initial,
    full,
    history,
    status,
    translating,
    messages,
    publishState,
    announcement,
    ai,
    toast,
  };
}

export type EditorSession = ReturnType<typeof useEditorSession>;
