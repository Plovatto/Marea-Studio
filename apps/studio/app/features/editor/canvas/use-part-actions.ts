import { createTranslator, studio, type Locale } from '@marea/i18n';
import type { Site } from '@marea/schema';
import {
  useEffect,
  useRef,
  type CSSProperties,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from 'react';
import { flushSync } from 'react-dom';
import { animationPartOf } from '../appearance/index.ts';
import type { FreeHandlers } from '../free/index.ts';
import {
  focusTarget,
  PART_SELECTOR,
  partKind,
  partRule,
  partSelector,
  partTab,
  readLook,
  type Change,
  type CloseResult,
  type ItemMove,
  type PartRef,
} from '../move/index.ts';
import { setHidden } from '../shared/index.ts';
import type { CanvasTabs } from './canvas-tabs.ts';

const t = createTranslator(studio);

interface PartActionsOptions extends Pick<CanvasTabs, 'onSelect' | 'onPick'> {
  locale: Locale;
  site: Site;
  frame: RefObject<HTMLDivElement | null>;
  selectedId: string | null;
  change: Change;
  endEdit: () => void;
  cancelEdit: () => void;
  announce: (message: string) => void;
  flash: (message: string) => void;
  free: FreeHandlers;
  items: ItemMove;
  part: PartRef | null;
  setPicked: (ref: PartRef | null) => void;
  setLook: Dispatch<SetStateAction<CSSProperties | null>>;
  pointer: RefObject<boolean>;
  nameOf: (ref: PartRef) => string;
}

export function usePartActions({
  locale,
  site,
  frame,
  selectedId,
  onSelect,
  onPick,
  change,
  endEdit,
  cancelEdit,
  announce,
  flash,
  free,
  items,
  part,
  setPicked,
  setLook,
  pointer,
  nameOf,
}: Readonly<PartActionsOptions>) {
  const takeFocus = useRef(false);

  useEffect(() => {
    if (!part) {
      setPicked(null);
      setLook(null);
      return;
    }
    if (takeFocus.current) {
      takeFocus.current = false;
      focusTarget(frame.current?.querySelector<HTMLElement>(partSelector(part)));
    }
  }, [part, frame, setPicked, setLook]);

  const focusPart = (ref: PartRef) => {
    focusTarget(frame.current?.querySelector<HTMLElement>(partSelector(ref)));
  };

  const choose = (ref: PartRef) => {
    free.pick(null);
    items.pick(ref.itemId === undefined ? null : { sectionId: ref.sectionId, itemId: ref.itemId });
    setPicked(ref);
    onPick(ref.sectionId, partTab(ref), animationPartOf(ref));
    announce(t(locale, 'partSelected', { part: nameOf(ref) }));
  };

  const startEdit = (ref: PartRef) => {
    const element = frame.current?.querySelector(partSelector(ref));
    if (partKind(ref) !== 'text' || !element || !partRule(site, ref)) return;
    if (ref.sectionId !== selectedId) onSelect(ref.sectionId);
    onPick(ref.sectionId, 'texts', animationPartOf(ref));
    setPicked(ref);
    setLook(readLook(element));
    announce(t(locale, 'partEditing', { part: nameOf(ref) }));
  };

  const finishEdit = (result: CloseResult, focusAfter: boolean) => {
    if (!part) return;
    if (result === 'commit') endEdit();
    else cancelEdit();
    announce(
      t(locale, result === 'commit' ? 'partEditDone' : 'partEditCancelled', { part: nameOf(part) }),
    );
    if (!focusAfter) {
      setLook(null);
      return;
    }
    flushSync(() => {
      setLook(null);
    });
    focusPart(part);
  };

  const remove = (ref: PartRef) => {
    const { hide } = ref;
    if (!hide) return;
    change((current) => setHidden(current, ref.sectionId, hide, true));
    flushSync(() => {
      setPicked(null);
    });
    announce(t(locale, 'partRemoved', { part: nameOf(ref) }));
    flash(t(locale, 'partRemovedToast'));
    pointer.current = true;
    const remaining = frame.current?.querySelectorAll<HTMLElement>(
      `section[id="${ref.sectionId}"] ${PART_SELECTOR}`,
    );
    if (!Array.from(remaining ?? []).some(focusTarget)) {
      document.querySelector<HTMLElement>('[data-restore]')?.focus({ preventScroll: true });
    }
    pointer.current = false;
  };

  return { takeFocus, focusPart, choose, startEdit, finishEdit, remove };
}
