import type { Site } from '@marea/schema';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createAutosave, type SaveStatus, type Send } from './autosave.ts';
import type { EditorStore } from './store.ts';

export function useAutosave(store: EditorStore, rev: number, send: Send) {
  const [status, setStatus] = useState<SaveStatus>('saved');
  const [initial] = useState(() => ({ rev, send }));
  const current = useRef<ReturnType<typeof createAutosave>>(null);

  useEffect(() => {
    const autosave = createAutosave({
      site: store.getState().site,
      rev: initial.rev,
      send: initial.send,
      onStatus: setStatus,
    });
    current.current = autosave;
    const unsubscribe = store.subscribe((state, previous) => {
      if (state.site !== previous.site) autosave.changed(state.site);
    });
    const warn = (event: BeforeUnloadEvent) => {
      if (autosave.dirty()) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('beforeunload', warn);
      unsubscribe();
      autosave.dispose();
    };
  }, [store, initial]);

  const settle = useCallback(async () => current.current?.settle(), []);
  const hold = useCallback(() => current.current?.hold() ?? (() => undefined), []);
  const adopt = useCallback(
    (nextRev: number, apply: (site: Site) => Site) => current.current?.adopt(nextRev, apply),
    [],
  );

  return { status, settle, hold, adopt };
}
