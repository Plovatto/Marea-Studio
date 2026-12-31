import { DRAGGED, paintOffset } from '@marea/blocks';
import { createTranslator, itemMove, type Locale } from '@marea/i18n';
import type { Offset, Site } from '@marea/schema';
import { useRef, useState, type DragEvent, type PointerEvent, type RefObject } from 'react';
import {
  alignment,
  findItem,
  itemSelector,
  itemUnder,
  sameItem,
  snapOffset,
  storedOffset,
  type ActiveItem,
  type ItemRef,
} from './item-move.ts';
import { createGuideStore, type Guides } from './item-overlay.tsx';
import { placedText } from './item-text.ts';
import {
  beginGesture,
  driveGesture,
  gestureDelta,
  ownsPointer,
  pointOf,
  pulled,
  type Gesture,
} from './move-engine.ts';
import { clampOffset, sameOffset } from './part-move.ts';
import { measureElement, type Measured } from './part-place.ts';
import { useEdgeScroll } from './use-edge-scroll.ts';
import type { ItemFits } from './use-item-fits.ts';

const t = createTranslator(itemMove);

const DRAGGED_FLAG = DRAGGED.slice(1, -1);
const USER_SELECT = 'user-select';

interface Origin {
  left: number;
  top: number;
}

export interface Session extends Gesture {
  ref: ItemRef;
  element: HTMLElement;
  capture: Element;
  touch: boolean;
  start: Offset;
  current: Offset;
  measured: Measured;
  origin: Origin;
  reports: boolean;
  alt: boolean;
}

interface ItemSessionOptions {
  frame: RefObject<HTMLElement | null>;
  width: number;
  site: Site;
  selectedId: string | null;
  locale: Locale;
  announce: (message: string) => void;
  typing: boolean;
  compact: boolean;
  onSelect: (id: string) => void;
  shown: ActiveItem | undefined;
  session: RefObject<Session | null>;
  fits: ItemFits;
  commit: (item: ActiveItem, offset: Offset, editing?: string) => boolean;
  adopt: (ref: ItemRef) => void;
  closeBurst: (cancel: boolean) => boolean;
}

const settle = (value: number) => Math.round(value * 100) / 100;

function guidesOf(session: Session): Guides {
  const { measured, origin, start, current } = session;
  const { zoom, scale, rect, holder } = measured;
  const lines = alignment(start, current, rect, holder, zoom, scale);
  const top = settle((holder.top - origin.top) / zoom);
  const left = settle((holder.left - origin.left) / zoom);
  return {
    vertical: lines.x.map((x) => ({
      left: settle((x - origin.left) / zoom),
      top,
      width: 1,
      height: settle(holder.height / zoom),
    })),
    horizontal: lines.y.map((y) => ({
      left,
      top: settle((y - origin.top) / zoom),
      width: settle(holder.width / zoom),
      height: 1,
    })),
  };
}

export function useItemSession({
  frame,
  width,
  site,
  selectedId,
  locale,
  announce,
  typing,
  compact,
  onSelect,
  shown,
  session,
  fits,
  commit,
  adopt,
  closeBurst,
}: Readonly<ItemSessionOptions>) {
  const [dragging, setDragging] = useState(false);
  const [guideStore] = useState(createGuideStore);
  const listening = useRef<AbortController | null>(null);
  const latest = useRef<{
    pointerEnded: (event: globalThis.PointerEvent) => void;
    stop: () => void;
  }>({ pointerEnded: () => undefined, stop: () => undefined });
  const edge = useEdgeScroll(frame, compact);

  const setGuides = (next: Guides | null) => {
    guideStore.set(next);
    setDragging(next !== null);
  };

  const stopListening = () => {
    edge.end();
    listening.current?.abort();
    listening.current = null;
  };

  const listen = () => {
    stopListening();
    const control = new AbortController();
    listening.current = control;
    const { signal } = control;
    const ended = (event: globalThis.PointerEvent) => {
      latest.current.pointerEnded(event);
    };
    window.addEventListener('pointerup', ended, { capture: true, signal });
    window.addEventListener('pointercancel', ended, { capture: true, signal });
    window.addEventListener(
      'blur',
      () => {
        latest.current.stop();
      },
      { signal },
    );
    window.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape' || !session.current) return;
        event.preventDefault();
        event.stopPropagation();
        latest.current.stop();
      },
      { capture: true, signal },
    );
  };

  const begin = (event: PointerEvent<HTMLElement>, ref: ItemRef, capture: Element) => {
    const host = frame.current;
    const found = findItem(site, ref);
    const element = host?.querySelector<HTMLElement>(found ? itemSelector(found) : '');
    if (!host || !found || !element) return;
    const start = storedOffset(found.section, found.itemId);
    const measured = measureElement(host, width, element, start);
    if (!measured) return;
    const outer = host.getBoundingClientRect();
    element.removeAttribute(DRAGGED_FLAG);
    session.current = {
      ref,
      element,
      capture,
      touch: event.pointerType === 'touch',
      start,
      current: start,
      measured: { ...measured, range: fits.rangeFor(found, element, start) },
      origin: { left: outer.left, top: outer.top },
      reports: false,
      alt: false,
      ...beginGesture(event),
    };
    edge.begin();
    listen();
  };

  const finish = (keep: boolean) => {
    const current = session.current;
    if (!current) return;
    session.current = null;
    fits.clear();
    stopListening();
    setGuides(null);
    current.element.style.removeProperty(USER_SELECT);
    if (!current.dragged) return;
    if (current.capture === current.element && !current.touch) {
      current.element.setAttribute(DRAGGED_FLAG, '');
    }
    const item = findItem(site, current.ref);
    if (keep && item && !sameOffset(current.current, current.start)) {
      if (commit(item, current.current)) {
        if (selectedId !== item.sectionId) onSelect(item.sectionId);
        adopt(current.ref);
        announce(placedText(locale, item, current.current));
        return;
      }
    }
    paintOffset(current.element, current.start);
    if (!keep && item) announce(t(locale, 'cancelled', { position: item.index + 1 }));
  };

  const place = (current: Session) => {
    const { zoom, scale, rect, holder, range } = current.measured;
    const { dx, dy } = gestureDelta(current, edge.offset());
    const raw = {
      ...current.start,
      x: Math.round(current.start.x + dx / zoom / scale),
      y: Math.round(current.start.y + dy / zoom),
    };
    const placed = current.alt ? raw : snapOffset(current.start, raw, rect, holder, zoom, scale);
    current.current = clampOffset(placed, range);
    paintOffset(current.element, current.current);
    setGuides(guidesOf(current));
  };

  const drag = (current: Session, event: PointerEvent<HTMLElement>) => {
    current.alt = event.altKey;
    driveGesture(current, pointOf(event), edge, () => {
      place(current);
    });
  };

  latest.current = {
    pointerEnded: (event) => {
      if (ownsPointer(session.current, event)) finish(event.type === 'pointerup');
    },
    stop: () => {
      finish(false);
    },
  };

  const sync = (active: ActiveItem | undefined, stored: Offset | null) => {
    const current = session.current;
    if (!current || !active || !stored || !sameItem(current.ref, active)) return;
    if (sameOffset(current.start, stored)) return;
    session.current = null;
    stopListening();
    setGuides(null);
    current.element.style.removeProperty(USER_SELECT);
    paintOffset(current.element, stored);
  };

  const dispose = () => {
    stopListening();
    const current = session.current;
    session.current = null;
    if (current) paintOffset(current.element, current.start);
  };

  const abort = (event: PointerEvent<HTMLElement>) => {
    if (ownsPointer(session.current, event)) finish(false);
  };

  const handlers = {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      const target = event.target as Element;
      if (event.button !== 0 || !event.isPrimary || typing) return;
      if (target.closest('[data-edit-ui]') || target.closest('[data-control]')) return;
      const ref = itemUnder(site, target);
      if (!ref) return;
      if (event.pointerType === 'touch' && !sameItem(shown ?? null, ref)) return;
      closeBurst(false);
      begin(event, ref, target.closest('.mb-grid > li') ?? target);
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const current = session.current;
      if (!ownsPointer(current, event)) return;
      if (event.buttons !== 0) current.reports = true;
      if (current.reports && !current.touch && event.buttons === 0) {
        finish(current.dragged);
        return;
      }
      if (!current.dragged) {
        if (!pulled(current, pointOf(event))) return;
        current.dragged = true;
        if (!current.touch) current.capture.setPointerCapture(event.pointerId);
        current.element.style.setProperty(USER_SELECT, 'none');
      }
      drag(current, event);
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => {
      if (ownsPointer(session.current, event)) finish(true);
    },
    onPointerCancel: abort,
    onLostPointerCapture: abort,
    onDragStart: (event: DragEvent) => {
      if (session.current) event.preventDefault();
    },
  };

  const grab = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || !event.isPrimary || !shown) return;
    closeBurst(false);
    adopt(shown);
    begin(event, shown, event.currentTarget);
  };

  return { guideStore, dragging, sync, dispose, finish, handlers, grab };
}
