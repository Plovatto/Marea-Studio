import { DRAGGED } from '@marea/blocks';
import type { Locale } from '@marea/i18n';
import { useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import { sameFree, updateFree, type FreeRef, type FreeSpot } from './free-ops.ts';
import {
  freePositionText,
  freeWidthText,
  measureFree,
  paintFree,
  renderedLeft,
  spotAt,
  stepSpot,
  unpaintFree,
  widthAt,
  type FreeFrame,
} from './free-place.ts';
import type { Change } from './part-place.ts';
import { isDrag, keyOffset, ORIGIN } from './part-move.ts';
import { useEdgeScroll } from './use-edge-scroll.ts';
import { measureBox, type Box } from './use-part-box.ts';

type Mode = 'move' | 'size';

interface Drag {
  capture: Element;
  ref: FreeRef;
  mode: Mode;
  pointer: number;
  x: number;
  y: number;
  last: { x: number; y: number };
  frame: FreeFrame;
  dragged: boolean;
  spot: FreeSpot | null;
  width: number | null;
}

interface FreeEditOptions {
  frame: RefObject<HTMLElement | null>;
  width: number;
  picked: FreeRef | null;
  locale: Locale;
  announce: (message: string) => void;
  change: Change;
  endEdit: () => void;
  autoScroll: boolean;
}

export interface FreeHost {
  host: HTMLElement | null;
  width: number;
  change: Change;
}

const draggedFlag = DRAGGED.slice(1, -1);

export function placeFree(
  { host, width, change }: FreeHost,
  ref: FreeRef,
  pick: (frame: FreeFrame) => Partial<FreeSpot>,
  editing?: string,
) {
  const frame = host ? measureFree(host, ref, width) : null;
  if (!frame) return undefined;
  const patch = pick(frame);
  change((site) => updateFree(site, ref, patch), editing);
  return {
    x:
      patch.x === undefined
        ? Math.round(frame.left)
        : renderedLeft(patch.x, frame.width, frame.layerWidth, frame.safe),
    y: patch.y ?? Math.round(frame.top - frame.safe),
  };
}

export function sizeFree({ host, width, change }: FreeHost, ref: FreeRef, w: number) {
  const frame = host ? measureFree(host, ref, width) : null;
  if (!frame) return undefined;
  const next = widthAt(frame, w);
  change((site) => updateFree(site, ref, { w: next }));
  return next;
}

export const freeKey = (ref: FreeRef, field: string) => `${ref.sectionId}.free.${ref.id}.${field}`;

export function useFreeEdit({
  frame,
  width,
  picked,
  locale,
  announce,
  change,
  endEdit,
  autoScroll,
}: FreeEditOptions) {
  const edge = useEdgeScroll(frame, autoScroll);
  const drag = useRef<Drag | null>(null);
  const held = useRef<FreeSpot | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const tools = (): FreeHost => ({ host: frame.current, width, change });

  const follow = (current: Drag) => {
    const host = frame.current;
    if (host) setBox(measureBox(host, current.frame.element, width));
  };

  const stop = (current: Drag, keep: boolean) => {
    drag.current = null;
    edge.end();
    setBox(null);
    if (!current.dragged) return;
    if (current.mode === 'move') current.frame.element.setAttribute(draggedFlag, '');
    const patch =
      current.mode === 'move' ? current.spot && { ...current.spot } : { w: current.width };
    const done = keep && patch && change((site) => updateFree(site, current.ref, patch));
    if (!done) {
      unpaintFree(current.frame);
      return;
    }
    if (current.mode === 'size' && current.width !== null) {
      announce(freeWidthText(locale, current.width));
    } else if (current.spot) {
      const { frame: measured, spot } = current;
      const left = renderedLeft(spot.x, measured.width, measured.layerWidth, measured.safe);
      announce(freePositionText(locale, { x: left, y: spot.y }));
    }
  };

  const begin = (event: PointerEvent<HTMLElement>, ref: FreeRef, mode: Mode, target: Element) => {
    const host = frame.current;
    const measured = host ? measureFree(host, ref, width) : null;
    if (!measured) return;
    target.setPointerCapture(event.pointerId);
    drag.current = {
      ref,
      mode,
      capture: target,
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      last: { x: event.clientX, y: event.clientY },
      frame: measured,
      dragged: false,
      spot: null,
      width: null,
    };
    edge.begin();
  };

  const apply = (current: Drag) => {
    const dx = current.last.x - current.x;
    const dy = current.last.y - current.y + edge.offset();
    if (!current.dragged && !isDrag(dx, dy)) return false;
    current.dragged = true;
    const measured = current.frame;
    if (current.mode === 'move') {
      current.spot = spotAt(
        measured,
        measured.left + dx / measured.zoom,
        measured.top + dy / measured.zoom,
      );
      paintFree(measured, current.spot, null);
    } else {
      current.width = widthAt(measured, measured.width + dx / measured.zoom);
      paintFree(measured, null, current.width);
    }
    follow(current);
    return true;
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const current = drag.current;
    if (current?.pointer !== event.pointerId) return;
    current.last = { x: event.clientX, y: event.clientY };
    if (!apply(current)) return;
    edge.follow(event.clientY, () => {
      apply(current);
    });
  };

  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    const current = drag.current;
    if (current?.pointer === event.pointerId) stop(current, true);
  };

  const onPointerCancel = (event: PointerEvent<HTMLElement>) => {
    const current = drag.current;
    if (current?.pointer === event.pointerId) stop(current, false);
  };

  const onLostCapture = (event: PointerEvent<HTMLElement>) => {
    const current = drag.current;
    if (current?.pointer === event.pointerId && event.target === current.capture) {
      stop(current, false);
    }
  };

  const pointer = {
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onLostPointerCapture: onLostCapture,
  };

  const grab = (event: PointerEvent<HTMLElement>, ref: FreeRef, target: Element) => {
    if (event.button === 0) begin(event, ref, 'move', target);
  };

  const resize = {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0 || !picked) return;
      event.stopPropagation();
      begin(event, picked, 'size', event.currentTarget);
    },
  };

  const cancel = () => {
    const current = drag.current;
    if (!current) return false;
    stop(current, false);
    return true;
  };

  const letGo = () => {
    const placed = held.current;
    if (!placed) return;
    held.current = null;
    endEdit();
    announce(freePositionText(locale, placed));
  };

  const nudge = {
    onKeyDown: (event: KeyboardEvent, ref: FreeRef) => {
      if (!sameFree(ref, picked) || event.altKey || event.ctrlKey || event.metaKey) return false;
      const step = keyOffset(ORIGIN, event.key, event.shiftKey);
      if (!step) return false;
      event.preventDefault();
      if (!event.repeat) endEdit();
      const moved = placeFree(
        tools(),
        ref,
        (measured) => stepSpot(measured, step),
        freeKey(ref, 'place'),
      );
      held.current = moved ?? held.current;
      return true;
    },
    onKeyUp: letGo,
    onBlur: letGo,
  };

  const nudgeBy = (ref: FreeRef, dx: number, dy: number) => {
    placeFree(
      tools(),
      ref,
      (measured) => stepSpot(measured, { x: dx, y: dy }),
      freeKey(ref, 'place'),
    );
  };

  return { box, pointer, grab, resize, cancel, nudge, nudgeBy };
}
