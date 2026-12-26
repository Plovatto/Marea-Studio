import { createTranslator, itemMove, studio, type Locale } from '@marea/i18n';
import type { AnimationPart, Site } from '@marea/schema';
import {
  useEffect,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import type { FreeCanvasView } from './free-canvas.tsx';
import { sameFree } from './free-ops.ts';
import { freeSelector, readFree } from './free-place.ts';
import type { FreeRef } from './free-ops.ts';
import { sameItem } from './item-move.ts';
import { ItemActions } from './item-actions.tsx';
import {
  closestPart,
  partKey,
  partKind,
  partSelector,
  readPart,
  type PartRef,
  type SectionTab,
} from './part-edit.ts';
import { targetOf } from './part-place.ts';
import { MoveHandle } from './move-handle.tsx';
import { useLatest } from './use-latest.ts';
import type { Box } from './use-part-box.ts';
import { phoneActions, type PartSheet } from './phone-actions.ts';
import type { MoveMode } from './phone-context.ts';
import { freeName } from './use-free-actions.ts';
import { useHoldDrag } from './use-hold-drag.ts';
import { useLongPress, type HeldPointer } from './use-long-press.ts';
import type { ItemMove } from './use-item-move.tsx';
import type { PartMoveState } from './use-part-move.ts';

const t = createTranslator(studio);
const tItem = createTranslator(itemMove);

interface PhoneFree {
  picked: FreeRef | null;
  pick: (ref: FreeRef | null) => void;
  onStyle: () => void;
  onAnimate: () => void;
}

interface PhoneCanvasOptions {
  locale: Locale;
  down: (event: PointerEvent<HTMLElement>) => void;
  frameWidth: number;
  box: Box | null;
  frame: RefObject<HTMLDivElement | null>;
  site: Site;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onTab: (sectionId: string, tab: SectionTab, part?: AnimationPart) => void;
  move: MoveMode | null;
  slot: HTMLElement | null;
  part: PartRef | null;
  barred: boolean;
  text: string | undefined;
  animates: boolean;
  motionPart: AnimationPart | undefined;
  free: PhoneFree;
  freeCanvas: FreeCanvasView;
  items: ItemMove;
  moving: PartMoveState;
  choose: (ref: PartRef) => void;
  startEdit: (ref: PartRef) => void;
  remove: (ref: PartRef) => void;
  nameOf: (ref: PartRef) => string;
}

const selectedElement = (
  host: HTMLElement | null,
  part: PartRef | null,
  picked: FreeRef | null,
) => {
  if (part) return host?.querySelector<HTMLElement>(partSelector(part)) ?? null;
  if (picked) return host?.querySelector<HTMLElement>(freeSelector(picked)) ?? null;
  return null;
};

export function usePhoneCanvas({
  down,
  frameWidth,
  box,
  locale,
  frame,
  site,
  selectedId,
  onSelect,
  onTab,
  move,
  slot,
  part,
  barred,
  text,
  animates,
  motionPart,
  free,
  freeCanvas,
  items,
  moving,
  choose,
  startEdit,
  remove,
  nameOf,
}: Readonly<PhoneCanvasOptions>) {
  const kind = move?.kind ?? null;
  const freeKey = free.picked ? `${free.picked.sectionId}.${free.picked.id}` : '';
  const partId = part ? partKey(part) : '';
  const selection = move ? `${partId}|${freeKey}` : '';

  const startPart = (ref: PartRef) => {
    const owner = site.sections.find((entry) => entry.id === ref.sectionId);
    if (!move || !targetOf(owner, ref)) return false;
    move.start('part');
    return true;
  };

  const startHold = (target: Element) => {
    if (!move) return false;
    const freeRef = readFree(target);
    if (freeRef) {
      free.pick(freeRef);
      move.start('free');
      return true;
    }
    const card = items.at(target);
    if (card) {
      if (card.sectionId !== selectedId) onSelect(card.sectionId);
      items.openBar(target);
      move.start('item');
      return true;
    }
    const element = closestPart(target);
    const ref = element ? readPart(element) : undefined;
    if (!ref) return false;
    if (ref.sectionId !== selectedId) onSelect(ref.sectionId);
    choose(ref);
    return startPart(ref);
  };

  const drag = useHoldDrag(frame, move !== null);

  const hold = (target: Element, pointer: HeldPointer) => {
    if (startHold(target)) drag.hand(pointer);
  };

  const press = useLongPress(move !== null && kind === null, hold);

  const holdsTarget = (target: Element) => {
    if (target.closest('[data-edit-ui]')) return true;
    if (kind === 'free') return sameFree(readFree(target) ?? null, free.picked);
    if (kind === 'item') return sameItem(items.at(target) ?? null, items.target ?? null);
    return false;
  };

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (kind === null || holdsTarget(event.target as Element)) down(event);
    press.handlers.onPointerDown(event);
  };

  const intercept = (event: MouseEvent) => {
    if (press.swallowClick(event)) return true;
    if (kind === null) return false;
    event.preventDefault();
    return true;
  };

  useEffect(() => {
    if (!move) return undefined;
    const { nudge } = move;
    const nudgers = {
      item: items.nudgeBy,
      part: moving.nudgeBy,
      free: freeCanvas.tools?.nudgeBy ?? null,
    };
    nudge.current = kind ? nudgers[kind] : null;
    return () => {
      nudge.current = null;
    };
  });

  const touchTarget = kind === 'free' && free.picked ? freeSelector(free.picked) : null;

  useEffect(() => {
    if (touchTarget === null) return undefined;
    const element = frame.current?.querySelector<HTMLElement>(touchTarget);
    element?.style.setProperty('touch-action', 'none', 'important');
    return () => {
      element?.style.removeProperty('touch-action');
    };
  }, [touchTarget, frame]);

  const scrollTarget = useLatest(() => selectedElement(frame.current, part, free.picked));

  useEffect(() => {
    if (!selection || kind !== null) return undefined;
    const id = window.requestAnimationFrame(() => {
      const target = scrollTarget.current();
      if (target && typeof target.scrollIntoView === 'function') {
        target.scrollIntoView({ block: 'nearest' });
      }
    });
    return () => {
      window.cancelAnimationFrame(id);
    };
  }, [selection, kind, scrollTarget]);

  const handleBox = moving.box ?? box;
  const controls = moving.move?.controls;
  const handle =
    kind === 'part' && controls && handleBox ? (
      <MoveHandle
        box={handleBox}
        frameWidth={frameWidth}
        events={{
          onPointerDown: controls.onPointerDown,
          onPointerMove: controls.onPointerMove,
          onPointerUp: controls.onPointerUp,
          onPointerCancel: controls.onPointerCancel,
          onLostPointerCapture: controls.onLostPointerCapture,
        }}
      />
    ) : null;

  const partSheet = (): PartSheet | null => {
    if (!part || !barred || !text) return null;
    const isText = partKind(part) === 'text';
    return {
      primary: {
        label: t(locale, isText ? 'partEdit' : 'navTabTexts'),
        onClick: () => {
          if (isText) startEdit(part);
          else onTab(part.sectionId, 'texts');
        },
      },
      onAnimate:
        animates && motionPart
          ? () => {
              onTab(part.sectionId, 'animation', motionPart);
            }
          : undefined,
      movable: moving.move !== undefined,
      moved: moving.move?.moved ?? false,
      onReset: () => {
        moving.move?.onReset();
      },
      onRemove: part.hide
        ? () => {
            remove(part);
          }
        : undefined,
    };
  };

  const groupLabel = () => {
    if (part) return t(locale, 'partBar', { part: nameOf(part) });
    if (freeCanvas.tools) {
      return t(locale, 'partBar', { part: freeName(locale, freeCanvas.tools.element) });
    }
    return tItem(locale, 'bar', { position: (items.target?.index ?? 0) + 1 });
  };

  let sheet: ReactNode = null;
  if (move && slot && kind === null) {
    const actions = phoneActions({
      locale,
      free: freeCanvas.tools
        ? { ...freeCanvas.tools, onStyle: free.onStyle, onAnimate: free.onAnimate }
        : null,
      part: partSheet(),
      item: items.target
        ? { moved: items.targetMoved, onLayer: items.layer, onReset: items.reset }
        : null,
      onMove: (next) => {
        move.start(next);
      },
    });
    sheet = createPortal(
      <div data-edit-ui>
        <ItemActions label={groupLabel()} actions={actions} />
      </div>,
      slot,
    );
  }

  return { press, intercept, onPointerDown, handle, sheet };
}
