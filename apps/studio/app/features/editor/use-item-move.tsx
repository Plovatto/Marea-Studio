import { paintOffset } from '@marea/blocks';
import { createTranslator, itemMove, type Locale } from '@marea/i18n';
import { LIMITS, type Offset, type Site } from '@marea/schema';
import {
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from 'react';
import { flushSync } from 'react-dom';
import { setItemOffset } from './items.ts';
import {
  alignment,
  atLimit,
  BURST_MS,
  findItem,
  ITEM_STEPS,
  itemSelector,
  itemUnder,
  sameItem,
  sectionOf,
  snapOffset,
  stepLayer,
  storedOffset,
  withLayer,
  type ActiveItem,
  type ItemRef,
  type LayerStep,
} from './item-move.ts';
import { ItemBar, ItemGuides, type Guides } from './item-overlay.tsx';
import { clampOffset, isDrag, keyOffset, ORIGIN, sameOffset } from './part-move.ts';
import { measureElement, type Change, type Measured } from './part-place.ts';
import { usePartBox } from './use-part-box.ts';

const t = createTranslator(itemMove);

const DRAGGED_FLAG = 'data-dragged';
const TOUCH_ACTION = 'touch-action';
const USER_SELECT = 'user-select';

interface Origin {
  left: number;
  top: number;
}

interface Session {
  ref: ItemRef;
  element: HTMLElement;
  capture: Element;
  touch: boolean;
  start: Offset;
  current: Offset;
  measured: Measured;
  origin: Origin;
  pointer: number;
  x: number;
  y: number;
  dragged: boolean;
}

interface ItemMoveOptions {
  frame: RefObject<HTMLElement | null>;
  width: number;
  site: Site;
  selectedId: string | null;
  layout: string;
  typing: boolean;
  locale: Locale;
  announce: (message: string) => void;
  change: Change;
  endEdit: () => void;
  cancelEdit: () => void;
  onSelect: (id: string) => void;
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

export function useItemMove({
  frame,
  width,
  site,
  selectedId,
  layout,
  typing,
  locale,
  announce,
  change,
  endEdit,
  cancelEdit,
  onSelect,
}: ItemMoveOptions) {
  const [picked, setPicked] = useState<ItemRef | null>(null);
  const [engaged, setEngaged] = useState(false);
  const [guides, setGuides] = useState<Guides | null>(null);
  const session = useRef<Session | null>(null);
  const burst = useRef<{ timer: number; at: number; text: string } | null>(null);
  const active: ActiveItem | undefined =
    sectionOf(picked) === selectedId ? findItem(site, picked) : undefined;
  const selector = active ? itemSelector(active) : null;
  const box = usePartBox(frame, selector, width, layout);
  const activeKey = active ? `${active.sectionId}.${active.itemId}` : '';

  useEffect(() => {
    setPicked((current) => (current && current.sectionId !== selectedId ? null : current));
  }, [selectedId]);

  useEffect(() => {
    const element = selector ? frame.current?.querySelector<HTMLElement>(selector) : null;
    if (!element) return undefined;
    element.style.setProperty(TOUCH_ACTION, 'none');
    return () => {
      element.style.removeProperty(TOUCH_ACTION);
    };
  }, [frame, selector, layout, activeKey]);

  useEffect(
    () => () => {
      const open = burst.current;
      if (open) window.clearTimeout(open.timer);
      const current = session.current;
      session.current = null;
      if (current) paintOffset(current.element, current.start);
    },
    [],
  );

  const placedText = (item: ActiveItem, offset: Offset) => {
    const count = new Intl.NumberFormat(locale);
    return t(locale, 'placed', {
      position: item.index + 1,
      x: count.format(offset.x),
      y: count.format(offset.y),
      layer: count.format(offset.layer ?? 0),
    });
  };

  const commit = (item: ActiveItem, offset: Offset, editing?: string) => {
    if (atLimit(item.section, item.itemId)) {
      announce(t(locale, 'limit', { max: LIMITS.positioned }));
      return false;
    }
    return change(
      (current) => setItemOffset(current, item.sectionId, item.itemId, offset),
      editing,
    );
  };

  const pick = (ref: ItemRef | null, silent = true, engage = false) => {
    if (sameItem(ref, picked)) {
      if (engage) setEngaged(true);
      return;
    }
    setPicked(ref);
    setEngaged(engage);
    const found = ref ? findItem(site, ref) : undefined;
    if (!silent && found) announce(t(locale, 'selected', { position: found.index + 1 }));
  };

  const closeBurst = (cancel: boolean) => {
    const open = burst.current;
    if (!open) return false;
    burst.current = null;
    window.clearTimeout(open.timer);
    if (cancel) {
      cancelEdit();
      return true;
    }
    endEdit();
    announce(open.text);
    return true;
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
      measured,
      origin: { left: outer.left, top: outer.top },
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      dragged: false,
    };
  };

  const finish = (keep: boolean) => {
    const current = session.current;
    if (!current) return;
    session.current = null;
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
        setPicked(current.ref);
        setEngaged(true);
        announce(placedText(item, current.current));
        return;
      }
    }
    paintOffset(current.element, current.start);
    if (!keep && item) announce(t(locale, 'cancelled', { position: item.index + 1 }));
  };

  const drag = (current: Session, event: PointerEvent<HTMLElement>) => {
    const { zoom, scale, rect, holder, range } = current.measured;
    const raw = {
      ...current.start,
      x: Math.round(current.start.x + (event.clientX - current.x) / zoom / scale),
      y: Math.round(current.start.y + (event.clientY - current.y) / zoom),
    };
    const placed = event.altKey ? raw : snapOffset(current.start, raw, rect, holder, zoom, scale);
    current.current = clampOffset(placed, range);
    paintOffset(current.element, current.current);
    setGuides(guidesOf(current));
  };

  const abort = (event: PointerEvent<HTMLElement>) => {
    if (session.current?.pointer === event.pointerId) finish(false);
  };

  const handlers = {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      const target = event.target as Element;
      if (event.button !== 0 || !event.isPrimary || typing) return;
      if (target.closest('[data-edit-ui]') || target.closest('[data-control]')) return;
      const ref = itemUnder(site, target);
      if (!ref) return;
      if (event.pointerType === 'touch' && !sameItem(active ?? null, ref)) return;
      closeBurst(false);
      begin(event, ref, target.closest('.mb-grid > li') ?? target);
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const current = session.current;
      if (current?.pointer !== event.pointerId) return;
      if (!current.dragged) {
        if (!isDrag(event.clientX - current.x, event.clientY - current.y)) return;
        current.dragged = true;
        if (!current.touch) current.capture.setPointerCapture(event.pointerId);
        current.element.style.setProperty(USER_SELECT, 'none');
      }
      drag(current, event);
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => {
      if (session.current?.pointer === event.pointerId) finish(true);
    },
    onPointerCancel: abort,
    onLostPointerCapture: abort,
    onDragStart: (event: DragEvent) => {
      if (session.current) event.preventDefault();
    },
  };

  const grab = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || !event.isPrimary || !active) return;
    closeBurst(false);
    begin(event, active, event.currentTarget);
  };

  const keyDown = (event: KeyboardEvent, target: Element) => {
    if (!active || typing || event.altKey || event.ctrlKey || event.metaKey) return false;
    if (!sameItem(itemUnder(site, target) ?? null, active)) return false;
    const start = storedOffset(active.section, active.itemId);
    const next = keyOffset(start, event.key, event.shiftKey, ITEM_STEPS);
    if (!next) return false;
    event.preventDefault();
    const host = frame.current;
    const element = host?.querySelector<HTMLElement>(itemSelector(active));
    const measured = host && element ? measureElement(host, width, element, start) : null;
    if (!measured) return true;
    const placed = clampOffset(next, measured.range);
    if (sameOffset(placed, start)) return true;
    const now = Date.now();
    const open = burst.current;
    if (open && now - open.at > BURST_MS) closeBurst(false);
    else if (!open) endEdit();
    if (!commit(active, placed, `${active.sectionId}.offsets.${active.itemId}`)) return true;
    setEngaged(true);
    const last = burst.current;
    if (last) window.clearTimeout(last.timer);
    const timer = window.setTimeout(() => {
      closeBurst(false);
    }, BURST_MS);
    burst.current = { timer, at: now, text: placedText(active, placed) };
    return true;
  };

  const escape = () => {
    const current = session.current;
    if (current) {
      finish(false);
      return true;
    }
    if (!burst.current) return false;
    const position = active ? active.index + 1 : 0;
    closeBurst(true);
    announce(t(locale, 'cancelled', { position }));
    return true;
  };

  const dragging = guides !== null;
  const abortOnEscape = useRef<() => void>(() => undefined);
  abortOnEscape.current = () => {
    escape();
  };

  useEffect(() => {
    if (!dragging) return undefined;
    const stop = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      abortOnEscape.current();
    };
    window.addEventListener('keydown', stop, true);
    return () => {
      window.removeEventListener('keydown', stop, true);
    };
  }, [dragging]);

  const layer = (step: LayerStep) => {
    if (!active) return;
    closeBurst(false);
    const current = storedOffset(active.section, active.itemId);
    const next = stepLayer(current.layer ?? 0, step);
    const params = {
      position: active.index + 1,
      layer: new Intl.NumberFormat(locale).format(next),
    };
    if (next === (current.layer ?? 0)) {
      announce(t(locale, 'layerEdge', params));
      return;
    }
    if (commit(active, withLayer(current, next))) announce(t(locale, 'layerDone', params));
  };

  const reset = () => {
    if (!active) return;
    closeBurst(false);
    const done = flushSync(() =>
      change((current) =>
        setItemOffset(current, active.sectionId, active.itemId, { ...ORIGIN, layer: 0 }),
      ),
    );
    if (!done) return;
    announce(t(locale, 'resetDone', { position: active.index + 1 }));
    frame.current?.querySelector<HTMLElement>('[role="toolbar"] button')?.focus();
  };

  const moved = active ? Object.hasOwn(active.section.offsets, active.itemId) : false;

  const overlay = (
    <>
      {guides ? <ItemGuides guides={guides} /> : null}
      {active && box && !typing && (engaged || moved) ? (
        <ItemBar
          key={activeKey}
          locale={locale}
          position={active.index + 1}
          box={box}
          frameWidth={width}
          moved={moved}
          faded={dragging}
          onGrab={grab}
          onLayer={layer}
          onReset={reset}
        />
      ) : null}
    </>
  );

  return {
    active,
    overlay,
    handlers,
    pick,
    at: (target: Element) => itemUnder(site, target),
    keyDown,
    escape,
    blur: () => {
      closeBurst(false);
    },
  };
}
