import type { EditorView } from '@marea/blocks';
import { createTranslator, studio, type Locale } from '@marea/i18n';
import { freeForm, type FreeKind } from '@marea/schema';
import {
  useMemo,
  useState,
  type DragEvent,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from 'react';
import { flushSync } from 'react-dom';
import { measureBox, readLook, usePartBox, type Change, type CloseResult } from '../move/index.ts';
import { isFreeKind } from './free-catalog.tsx';
import type { FreeHandlers } from './free-handlers.ts';
import { sameFree, typedFree, type FreeRef, type LayerMove } from './free-ops.ts';
import { freeLayout, freeSelector, readFree } from './free-place.ts';
import { chooseImage, FreeOverlay } from './free-overlay.tsx';
import type { FreeTyping } from './free-tools.tsx';
import { freeLabel, freeName } from './use-free-actions.ts';
import { useFreeDrop } from './use-free-drop.tsx';
import { useFreeEdit } from './use-free-edit.ts';

const t = createTranslator(studio);

const LAYER_KEYS: Readonly<Record<string, LayerMove>> = { ']': 'front', '[': 'back' };

interface FreeCanvasOptions {
  locale: Locale;
  frame: RefObject<HTMLElement | null>;
  width: number;
  hintId: string;
  free: FreeHandlers;
  change: Change;
  endEdit: () => void;
  cancelEdit: () => void;
  announce: (message: string) => void;
  compact: boolean;
  moving: boolean;
}

function typingOf(frame: HTMLElement, ref: FreeRef, kind: FreeKind, width: number) {
  const box = frame.querySelector(freeSelector(ref));
  const body = box?.querySelector('.mb-button') ?? box?.querySelector('.mb-free-body');
  const [rule] = freeForm(kind);
  if (!body || !rule) return null;
  return { look: readLook(body), rule, box: measureBox(frame, body, width) };
}

export function useFreeCanvas({
  locale,
  frame,
  width,
  hintId,
  free,
  change,
  endEdit,
  cancelEdit,
  announce,
  compact,
  moving,
}: FreeCanvasOptions) {
  const { picked, element } = free;
  const [typing, setTyping] = useState<FreeTyping | null>(null);
  const dropping = useFreeDrop({ frame, width, free, change, endEdit });
  const edit = useFreeEdit({
    frame,
    width,
    picked,
    locale,
    announce,
    change,
    endEdit,
    autoScroll: compact,
  });
  const layout = [width, freeLayout(element)].join('|');
  const resting = usePartBox(frame, picked ? freeSelector(picked) : null, width, layout);
  const box = edit.box ?? resting;
  const active = picked && element ? { ref: picked, element } : null;
  const editing = typing !== null && active !== null;

  const view = useMemo<NonNullable<EditorView['free']>>(
    () => ({
      hintId,
      emptyImage: t(locale, 'freeImageEmpty'),
      label: (entry) => freeLabel(locale, entry),
    }),
    [locale, hintId],
  );
  const freePicked = useMemo(() => (picked ? { id: picked.id, editing } : null), [picked, editing]);

  const focusElement = (ref: FreeRef) => {
    frame.current?.querySelector<HTMLElement>(freeSelector(ref))?.focus({ preventScroll: true });
  };

  const kindAt = (ref: FreeRef): FreeKind => {
    const node = frame.current?.querySelector<HTMLElement>(freeSelector(ref));
    const kind = node?.dataset.kind ?? '';
    return isFreeKind(kind) ? kind : 'forma';
  };

  const choose = (ref: FreeRef) => {
    if (sameFree(ref, picked)) return;
    free.pick(ref);
    const chosen = freeName(locale, { kind: kindAt(ref) });
    announce(t(locale, 'partSelected', { part: chosen }));
  };

  const startTyping = () => {
    const host = frame.current;
    if (!active || !host || !typedFree(active.element.kind)) return false;
    const next = typingOf(host, active.ref, active.element.kind, width);
    if (!next) return false;
    setTyping(next);
    announce(t(locale, 'partEditing', { part: freeName(locale, active.element) }));
    return true;
  };

  const finishTyping = (result: CloseResult, focusAfter: boolean) => {
    if (!active) return;
    if (result === 'commit') endEdit();
    else cancelEdit();
    const name = freeName(locale, active.element);
    announce(t(locale, result === 'commit' ? 'partEditDone' : 'partEditCancelled', { part: name }));
    flushSync(() => {
      setTyping(null);
    });
    if (focusAfter) focusElement(active.ref);
  };

  const focusBar = () => {
    frame.current?.querySelector<HTMLElement>('[role="toolbar"] button[tabindex="0"]')?.focus();
  };

  const click = (target: Element) => {
    const ref = readFree(target);
    if (!ref) {
      if (picked && !target.closest('[data-edit-ui]')) free.pick(null);
      return false;
    }
    choose(ref);
    return true;
  };

  const doubleClick = (target: Element) => {
    const ref = readFree(target);
    return ref !== undefined && sameFree(ref, picked) && startTyping();
  };

  const escape = (event: KeyboardEvent, target: Element) => {
    if (edit.cancel()) {
      event.preventDefault();
      return true;
    }
    if (!picked) return false;
    event.preventDefault();
    event.stopPropagation();
    if (target.closest('[role="toolbar"]')) focusElement(picked);
    else free.pick(null);
    return true;
  };

  const relayer = (event: KeyboardEvent, ref: FreeRef) => {
    const move = event.ctrlKey || event.metaKey ? LAYER_KEYS[event.key] : undefined;
    if (!move || !sameFree(ref, picked)) return false;
    event.preventDefault();
    free.layer(ref, move);
    return true;
  };

  const keyDown = (event: KeyboardEvent) => {
    const target = event.target as Element;
    if (event.key === 'Escape') return escape(event, target);
    if (event.key === 'F10' && event.altKey && active) {
      event.preventDefault();
      focusBar();
      return true;
    }
    const ref = target.closest('[data-edit-ui]') ? undefined : readFree(target);
    if (!ref) return false;
    if (relayer(event, ref) || edit.nudge.onKeyDown(event, ref)) return true;
    if (event.key === 'Enter' || event.key === 'F2' || event.key === ' ') {
      event.preventDefault();
      if (!sameFree(ref, picked)) choose(ref);
      else if (!startTyping()) free.onStyle();
    } else if (event.key === 'Delete') {
      event.preventDefault();
      if (sameFree(ref, picked)) free.remove(ref);
      else choose(ref);
    }
    return true;
  };

  const focus = (target: Element, byPointer: boolean) => {
    const ref = byPointer ? undefined : readFree(target);
    if (!ref) return false;
    choose(ref);
    return true;
  };

  const handlers = {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      const target = event.target as Element;
      if (target.closest('[data-edit-ui]')) return;
      const ref = readFree(target);
      const node = target.closest(`[data-free-id]`);
      if (!ref || !node || typing) return;
      choose(ref);
      if (compact && event.pointerType !== 'mouse' && !moving) return;
      edit.grab(event, ref, node);
    },
    ...edit.pointer,
    onDragStart: (event: DragEvent) => {
      if (readFree(event.target as Element)) event.preventDefault();
    },
    ...dropping.handlers,
  };

  const overlay = (
    <FreeOverlay
      locale={locale}
      dropBox={dropping.drop}
      active={active}
      box={box}
      typing={typing}
      resize={edit.resize}
      grab={edit.grab}
      free={free}
      change={change}
      startTyping={startTyping}
      finishTyping={finishTyping}
      compact={compact}
      moving={moving}
      width={width}
    />
  );

  const tools = active
    ? {
        element: active.element,
        chooseImage,
        edit: startTyping,
        duplicate: () => {
          free.duplicate(active.ref);
        },
        remove: () => {
          free.remove(active.ref);
        },
        layer: (move: LayerMove) => {
          free.layer(active.ref, move);
        },
        nudgeBy: (dx: number, dy: number) => {
          edit.nudgeBy(active.ref, dx, dy);
        },
      }
    : null;

  return {
    view,
    freePicked,
    tools,
    overlay,
    handlers,
    click,
    doubleClick,
    keyDown,
    focus,
    keyUp: edit.nudge.onKeyUp,
    blur: edit.nudge.onBlur,
  };
}

export type FreeCanvasView = ReturnType<typeof useFreeCanvas>;
