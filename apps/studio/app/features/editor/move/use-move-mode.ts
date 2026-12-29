import { createTranslator, phone, type Locale } from '@marea/i18n';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { restoreSnapshot, takeSnapshot, type Snapshot } from './move-snapshot.ts';
import type { Change } from './part-place.ts';
import type { MoveKind, MoveMode, Nudge } from './phone-context.ts';
import type { EditorStore } from '../shared/index.ts';

const t = createTranslator(phone);

export const MOVE_EDIT = 'phone.move';

interface MoveModeOptions {
  compact: boolean;
  store: EditorStore;
  locale: Locale;
  announce: (message: string) => void;
}

export function useMoveMode({ store, locale, announce, compact }: MoveModeOptions): MoveMode {
  const [kind, setKind] = useState<MoveKind | null>(null);
  const live = useRef(false);
  const saved = useRef<Snapshot | null>(null);
  const nudge = useRef<Nudge | null>(null);

  const start = useCallback(
    (next: MoveKind) => {
      if (!live.current) {
        store.getState().endEdit();
        saved.current = takeSnapshot(store);
        live.current = true;
        announce(t(locale, 'moveOn'));
      }
      setKind(next);
    },
    [store, locale, announce],
  );

  const stop = useCallback(
    (keep: boolean) => {
      if (!live.current) return;
      live.current = false;
      const snapshot = saved.current;
      saved.current = null;
      if (keep) store.getState().endEdit();
      else if (snapshot) restoreSnapshot(store, snapshot);
      setKind(null);
      announce(t(locale, 'moveOff'));
    },
    [store, locale, announce],
  );

  useEffect(() => {
    if (!compact) stop(true);
  }, [compact, stop]);

  const wrapChange = useCallback(
    (change: Change): Change =>
      (operation, editing) =>
        change(operation, live.current ? MOVE_EDIT : editing),
    [],
  );

  const guard = useCallback(
    (action: () => void) => () => {
      if (!live.current) action();
    },
    [],
  );

  useEffect(() => {
    if (kind === null) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      stop(false);
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
    };
  }, [kind, stop]);

  return useMemo(
    () => ({ kind, start, stop, nudge, wrapChange, guard }),
    [kind, start, stop, wrapChange, guard],
  );
}
