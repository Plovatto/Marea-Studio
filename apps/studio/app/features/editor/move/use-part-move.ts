import { paintOffset } from '@marea/blocks';
import { createTranslator, studio, type Locale } from '@marea/i18n';
import type { Offset } from '@marea/schema';
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from 'react';
import type { Section } from '../../../lib/sections.ts';
import { setOffset } from '../shared/index.ts';
import { partKey, samePart, type PartRef } from './part-edit.ts';
import {
  clampOffset,
  dragOffset,
  isDrag,
  keyOffset,
  ORIGIN,
  sameOffset,
  type MoveRange,
} from './part-move.ts';
import {
  measureMove,
  placeKey,
  placePart,
  positionText,
  resetPart,
  targetOf,
  type Change,
  type MoveTarget,
} from './part-place.ts';
import { useEdgeScroll } from './use-edge-scroll.ts';
import type { Box } from './use-part-box.ts';

const t = createTranslator(studio);

interface Pointer {
  id: number;
  x: number;
  y: number;
  base: Offset;
  last: { x: number; y: number };
  dragged: boolean;
}

interface Session extends MoveTarget {
  key: string;
  element: HTMLElement;
  anchor: Box;
  current: Offset;
  range: MoveRange;
  zoom: number;
  scale: number;
  keyboard: boolean;
  pointer?: Pointer | undefined;
}

interface MoveOptions {
  frame: RefObject<HTMLElement | null>;
  width: number;
  section: Section | undefined;
  part: PartRef | null;
  box: Box | null;
  locale: Locale;
  nameOf: (ref: PartRef) => string;
  announce: (message: string) => void;
  change: Change;
  endEdit: () => void;
  autoScroll: boolean;
}

interface MoveControls {
  pressed: boolean;
  onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLElement>) => void;
  onPointerUp: (event: PointerEvent<HTMLElement>) => void;
  onPointerCancel: (event: PointerEvent<HTMLElement>) => void;
  onLostPointerCapture: (event: PointerEvent<HTMLElement>) => void;
  onClick: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  onBlur: () => void;
}

export interface PartMove {
  controls: MoveControls;
  moved: boolean;
  onReset: () => void;
}

const keyOf = (target: MoveTarget | null) =>
  target ? `${partKey(target.ref)}:${target.part}` : '';

const shifted = (session: Session): Box => ({
  ...session.anchor,
  left: session.anchor.left + (session.current.x - session.start.x) * session.scale,
  top: session.anchor.top + session.current.y - session.start.y,
});

export function usePartMove({
  frame,
  width,
  section,
  part,
  box,
  locale,
  nameOf,
  announce,
  change,
  endEdit,
  autoScroll,
}: MoveOptions) {
  const target = targetOf(section, part);
  const name = part ? nameOf(part) : '';
  const commit = (moved: MoveTarget, offset: Offset) =>
    change((current) => setOffset(current, moved.ref.sectionId, moved.part, offset));
  const edge = useEdgeScroll(frame, autoScroll);
  const session = useRef<Session | null>(null);
  const dragged = useRef(false);
  const held = useRef<Offset | null>(null);
  const [view, setView] = useState<{ box: Box; keyboard: boolean } | null>(null);
  const key = keyOf(target);
  const start = target?.start;

  useEffect(() => {
    const current = session.current;
    if (!current || (current.key === key && current.start === start)) return;
    if (current.pointer) dragged.current = true;
    session.current = null;
    setView(null);
    paintOffset(current.element, current.key === key && start ? start : current.start);
  }, [key, start]);

  useEffect(
    () => () => {
      const current = session.current;
      session.current = null;
      if (current) paintOffset(current.element, current.start);
    },
    [],
  );

  const show = (current: Session | null) => {
    setView(current ? { box: shifted(current), keyboard: current.keyboard } : null);
  };

  const begin = (keyboard: boolean): Session | null => {
    const host = frame.current;
    if (!target || !box || !host) return null;
    const measured = measureMove(host, width, target);
    if (!measured) return null;
    const next: Session = {
      ...target,
      ...measured,
      key,
      anchor: box,
      current: target.start,
      keyboard,
    };
    session.current = next;
    return next;
  };

  const place = (current: Session, offset: Offset) => {
    current.current = clampOffset(offset, current.range);
    paintOffset(current.element, current.current);
    show(current);
  };

  const finish = (keep: boolean) => {
    const current = session.current;
    if (!current) return;
    session.current = null;
    edge.end();
    show(null);
    const changed = !sameOffset(current.current, current.start);
    if (keep && changed && commit(current, current.current)) {
      announce(t(locale, 'partMoveDone', { part: name }));
      return;
    }
    paintOffset(current.element, current.start);
    if (!keep && (current.keyboard || changed)) {
      announce(t(locale, 'partMoveCancelled', { part: name }));
    }
  };

  const release = (event: PointerEvent<HTMLElement>) => {
    const current = session.current;
    const pointer = current?.pointer;
    if (!current || pointer?.id !== event.pointerId) return undefined;
    current.pointer = undefined;
    edge.end();
    return { current, moved: pointer.dragged };
  };

  const abort = (event: PointerEvent<HTMLElement>) => {
    if (!release(event)) return;
    dragged.current = true;
    finish(false);
  };

  const drive = (current: Session, pointer: Pointer) => {
    const dx = pointer.last.x - pointer.x;
    const dy = pointer.last.y - pointer.y + edge.offset();
    place(current, dragOffset(pointer.base, dx, dy, current.zoom, current.scale));
  };

  const controls: MoveControls = {
    pressed: view?.keyboard ?? false,
    onPointerDown: (event) => {
      dragged.current = false;
      if (event.button !== 0) return;
      const current = session.current ?? begin(false);
      if (!current) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      current.pointer = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        base: current.current,
        last: { x: event.clientX, y: event.clientY },
        dragged: false,
      };
      edge.begin();
    },
    onPointerMove: (event) => {
      const current = session.current;
      const pointer = current?.pointer;
      if (!current || pointer?.id !== event.pointerId) return;
      const dx = event.clientX - pointer.x;
      const dy = event.clientY - pointer.y;
      if (!pointer.dragged && !isDrag(dx, dy)) return;
      pointer.dragged = true;
      pointer.last = { x: event.clientX, y: event.clientY };
      drive(current, pointer);
      edge.follow(event.clientY, () => {
        drive(current, pointer);
      });
    },
    onPointerUp: (event) => {
      const released = release(event);
      if (!released) return;
      dragged.current = released.moved;
      if (released.moved) finish(true);
      else if (!released.current.keyboard) session.current = null;
    },
    onPointerCancel: abort,
    onLostPointerCapture: abort,
    onClick: () => {
      if (dragged.current) {
        dragged.current = false;
        return;
      }
      if (session.current?.keyboard) {
        finish(true);
        return;
      }
      const current = begin(true);
      if (!current) return;
      show(current);
      announce(t(locale, 'partMoveStart', { part: name }));
    },
    onKeyDown: (event) => {
      dragged.current = false;
      const current = session.current;
      if (!current) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        if (current.pointer) dragged.current = true;
        finish(false);
        return;
      }
      if (!current.keyboard) return;
      const next = keyOffset(current.current, event.key, event.shiftKey);
      if (!next) return;
      event.preventDefault();
      event.stopPropagation();
      place(current, next);
      announce(positionText(locale, current.current));
    },
    onBlur: () => {
      if (session.current?.keyboard && !session.current.pointer) finish(true);
    },
  };

  const reset = (moved: MoveTarget) => {
    if (!resetPart({ change, announce, locale }, moved, name)) return;
    frame.current?.querySelector<HTMLElement>('[role="toolbar"] [data-move]')?.focus();
  };

  const move: PartMove | undefined = target
    ? {
        controls,
        moved: !sameOffset(target.start, ORIGIN),
        onReset: () => {
          reset(target);
        },
      }
    : undefined;

  const letGo = () => {
    const placed = held.current;
    if (!placed) return;
    held.current = null;
    endEdit();
    announce(positionText(locale, placed));
  };

  const nudge = {
    onKeyDown: (event: KeyboardEvent, ref: PartRef) => {
      if (!target || !samePart(ref, target.ref)) return false;
      if (event.altKey || event.ctrlKey || event.metaKey) return false;
      const next = keyOffset(target.start, event.key, event.shiftKey);
      if (!next) return false;
      event.preventDefault();
      if (!event.repeat) endEdit();
      const placed = placePart(
        { host: frame.current, width, change },
        target,
        next,
        placeKey(target),
      );
      held.current = placed ?? held.current;
      return true;
    },
    onKeyUp: letGo,
    onBlur: letGo,
  };

  const nudgeBy = (dx: number, dy: number) => {
    if (!target) return;
    const next = { ...target.start, x: target.start.x + dx, y: target.start.y + dy };
    placePart({ host: frame.current, width, change }, target, next, placeKey(target));
  };

  return { box: view?.box ?? null, move, nudge, nudgeBy };
}

export type PartMoveState = ReturnType<typeof usePartMove>;
