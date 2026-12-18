import { offsetScale, paintOffset, sideRoom } from '@marea/blocks';
import { createTranslator, studio, type Locale } from '@marea/i18n';
import type { Offset, Site } from '@marea/schema';
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from 'react';
import { flushSync } from 'react-dom';
import type { Section } from '../../lib/sections.ts';
import { setOffset } from './items.ts';
import { partKey, partSelector, type PartRef } from './part-edit.ts';
import {
  clampOffset,
  dragOffset,
  isDrag,
  keyOffset,
  movablePart,
  moveRange,
  offsetOf,
  ORIGIN,
  sameOffset,
  type MoveRange,
} from './part-move.ts';
import type { Box } from './use-part-box.ts';

const t = createTranslator(studio);

interface MoveTarget {
  ref: PartRef;
  part: string;
  start: Offset;
}

interface Pointer {
  id: number;
  x: number;
  y: number;
  base: Offset;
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
  change: (operation: (site: Site) => Site) => boolean;
}

function targetOf(section: Section | undefined, ref: PartRef | null): MoveTarget | null {
  const part = section && ref ? movablePart(section, ref) : undefined;
  return section && ref && part ? { ref, part, start: offsetOf(section, part) } : null;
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

function stillRect(element: HTMLElement) {
  if (typeof element.getAnimations !== 'function') return element.getBoundingClientRect();
  const animations = element.getAnimations();
  const effects = animations.map((animation) => animation.effect);
  for (const animation of animations) animation.effect = null;
  const rect = element.getBoundingClientRect();
  animations.forEach((animation, index) => {
    animation.effect = effects[index] ?? null;
  });
  return rect;
}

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
}: MoveOptions) {
  const target = targetOf(section, part);
  const name = part ? nameOf(part) : '';
  const commit = (moved: MoveTarget, offset: Offset) =>
    change((current) => setOffset(current, moved.ref.sectionId, moved.part, offset));
  const session = useRef<Session | null>(null);
  const dragged = useRef(false);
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
    const element = host.querySelector<HTMLElement>(partSelector(target.ref));
    const holder = element?.closest('section.mb-section');
    if (!element || !holder) return null;
    const zoom = host.getBoundingClientRect().width / width || 1;
    const scale = offsetScale(width);
    const rect = stillRect(element);
    const centered = holder.getAttribute('data-align') !== 'left';
    const range = moveRange(
      target.start,
      rect,
      holder.getBoundingClientRect(),
      zoom,
      scale,
      sideRoom(rect.width / zoom, centered, width),
    );
    const next: Session = {
      ...target,
      key,
      element,
      anchor: box,
      current: target.start,
      range,
      zoom,
      scale,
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
    return { current, moved: pointer.dragged };
  };

  const abort = (event: PointerEvent<HTMLElement>) => {
    if (!release(event)) return;
    dragged.current = true;
    finish(false);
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
        dragged: false,
      };
    },
    onPointerMove: (event) => {
      const current = session.current;
      const pointer = current?.pointer;
      if (!current || pointer?.id !== event.pointerId) return;
      const dx = event.clientX - pointer.x;
      const dy = event.clientY - pointer.y;
      if (!pointer.dragged && !isDrag(dx, dy)) return;
      pointer.dragged = true;
      place(current, dragOffset(pointer.base, dx, dy, current.zoom, current.scale));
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
      const count = new Intl.NumberFormat(locale);
      announce(
        t(locale, 'partMovePosition', {
          x: count.format(current.current.x),
          y: count.format(current.current.y),
        }),
      );
    },
    onBlur: () => {
      if (session.current?.keyboard && !session.current.pointer) finish(true);
    },
  };

  const reset = (moved: MoveTarget) => {
    if (!flushSync(() => commit(moved, ORIGIN))) return;
    announce(t(locale, 'partResetDone', { part: name }));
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

  return { box: view?.box ?? null, move };
}
