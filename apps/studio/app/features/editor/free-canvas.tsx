import type { EditorView } from '@marea/blocks';
import { createTranslator, studio, type Locale } from '@marea/i18n';
import { freeForm, LIMITS, type FreeKind } from '@marea/schema';
import {
  useMemo,
  useState,
  type DragEvent,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from 'react';
import { flushSync } from 'react-dom';
import { FREE_DRAG_TYPE, isFreeKind } from './free-catalog.tsx';
import {
  sameFree,
  typedFree,
  updateFree,
  type Free,
  type FreeRef,
  type FreeSpot,
  type LayerMove,
} from './free-ops.ts';
import { freeLayout, freeSelector, readFree, spotAt } from './free-place.ts';
import { FreeTools, type FreeTyping } from './free-tools.tsx';
import { MoveHandle } from './move-handle.tsx';
import type { CloseResult } from './part-overlay.tsx';
import type { Change } from './part-place.ts';
import { clamp } from './part-move.ts';
import { freeKey, placeFree, useFreeEdit } from './use-free-edit.ts';
import { freeLabel, freeName } from './use-free-actions.ts';
import { measureBox, readLook, usePartBox, type Box } from './use-part-box.ts';

const t = createTranslator(studio);

const DROP_SHIFT = 80;
const DROP_LIFT = 30;
const DROP_MAX_X = 900;
const DROP_EDIT = 'free.drop';

export interface FreeHandlers {
  picked: FreeRef | null;
  element: Free | undefined;
  pick: (ref: FreeRef | null) => void;
  add: (
    kind: FreeKind,
    sectionId?: string,
    spot?: FreeSpot,
    editing?: string,
  ) => FreeRef | undefined;
  addPhotos: (
    files: readonly File[],
    sectionId: string,
    spot: FreeSpot,
    editing: string,
  ) => Promise<readonly FreeRef[]>;
  duplicate: (ref: FreeRef) => void;
  remove: (ref: FreeRef) => void;
  layer: (ref: FreeRef, move: LayerMove) => void;
  quiet: RefObject<boolean>;
  onStyle: () => void;
  onAnimate: () => void;
}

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
  const [drop, setDrop] = useState<{ id: string; box: Box } | null>(null);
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

  const sectionUnder = (event: DragEvent) =>
    (event.target as Element).closest<HTMLElement>('section.mb-section');

  const carries = (event: DragEvent) =>
    event.dataTransfer.types.includes(FREE_DRAG_TYPE) || event.dataTransfer.types.includes('Files');

  const dropSpot = (event: DragEvent, section: HTMLElement, host: HTMLElement): FreeSpot => {
    const rect = section.getBoundingClientRect();
    const zoom = host.getBoundingClientRect().width / width || 1;
    const across = rect.width > 0 ? ((event.clientX - rect.left) / rect.width) * LIMITS.freeX : 0;
    return {
      x: clamp(Math.round(across - DROP_SHIFT), 0, DROP_MAX_X),
      y: clamp(Math.round((event.clientY - rect.top) / zoom - DROP_LIFT), 0, LIMITS.freeY),
    };
  };

  const settle = (host: HTMLElement, refs: readonly FreeRef[]) => {
    const drawnWidth = Number.parseFloat(host.style.width) || width;
    for (const ref of refs) {
      placeFree(
        { host, width: drawnWidth, change },
        ref,
        (drawn) => spotAt(drawn, drawn.left, drawn.top),
        DROP_EDIT,
      );
    }
    endEdit();
  };

  const dropPhotos = async (files: readonly File[], sectionId: string, spot: FreeSpot) => {
    const placed = await free.addPhotos(files, sectionId, spot, DROP_EDIT);
    const host = frame.current;
    if (host) settle(host, placed);
  };

  const handlers = {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      const target = event.target as Element;
      if (target.closest('[data-edit-ui]')) return;
      const ref = readFree(target);
      const node = target.closest(`[data-free-id]`);
      if (!ref || !node || typing) return;
      choose(ref);
      if (compact && event.pointerType === 'touch' && !moving) return;
      edit.grab(event, ref, node);
    },
    ...edit.pointer,
    onDragStart: (event: DragEvent) => {
      if (readFree(event.target as Element)) event.preventDefault();
    },
    onDragOver: (event: DragEvent) => {
      const section = sectionUnder(event);
      const host = frame.current;
      if (!carries(event)) return;
      event.preventDefault();
      if (!section || !host) {
        event.dataTransfer.dropEffect = 'none';
        return;
      }
      event.dataTransfer.dropEffect = 'copy';
      if (drop?.id !== section.id)
        setDrop({ id: section.id, box: measureBox(host, section, width) });
    },
    onDragLeave: (event: DragEvent) => {
      const next = event.relatedTarget as Node | null;
      if (!next || !(event.currentTarget as Node).contains(next)) setDrop(null);
    },
    onDrop: (event: DragEvent) => {
      const section = sectionUnder(event);
      const host = frame.current;
      setDrop(null);
      if (!section || !host) return;
      const files = Array.from(event.dataTransfer.files);
      const kind = event.dataTransfer.getData(FREE_DRAG_TYPE);
      if (files.length > 0) {
        event.preventDefault();
        void dropPhotos(files, section.id, dropSpot(event, section, host));
        return;
      }
      if (!isFreeKind(kind)) return;
      event.preventDefault();
      const added = flushSync(() =>
        free.add(kind, section.id, dropSpot(event, section, host), DROP_EDIT),
      );
      settle(host, added ? [added] : []);
    },
  };

  const chooseImage = () => {
    document.querySelector<HTMLInputElement>('[data-free-upload] input[type="file"]')?.click();
  };

  const overlay = (
    <>
      {drop ? (
        <div
          aria-hidden="true"
          data-edit-ui
          style={{
            left: drop.box.left + 8,
            top: drop.box.top + 8,
            width: drop.box.width - 16,
            height: drop.box.height - 16,
          }}
          className="pointer-events-none absolute z-[9] grid place-items-center rounded-[14px] border-2 border-dashed border-[#0e6e78] bg-[rgba(14,110,120,0.08)] font-[Inter,sans-serif] text-[15px] font-semibold text-[#0e6e78]"
        >
          {t(locale, 'freeDropHere')}
        </div>
      ) : null}
      {active && box ? (
        <FreeTools
          locale={locale}
          element={active.element}
          name={freeName(locale, active.element)}
          box={box}
          typing={typing}
          resize={edit.resize}
          onImage={chooseImage}
          onEdit={() => {
            startTyping();
          }}
          onStyle={free.onStyle}
          onAnimate={free.onAnimate}
          onDuplicate={() => {
            free.duplicate(active.ref);
          }}
          onRemove={() => {
            free.remove(active.ref);
          }}
          onText={(text) => {
            change((site) => updateFree(site, active.ref, { text }), freeKey(active.ref, 'text'));
          }}
          onClose={finishTyping}
          compact={compact}
        />
      ) : null}
      {compact && moving && active && box ? (
        <MoveHandle
          box={box}
          frameWidth={width}
          events={{
            onPointerDown: (event) => {
              if (event.button === 0) edit.grab(event, active.ref, event.currentTarget);
            },
          }}
        />
      ) : null}
    </>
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
