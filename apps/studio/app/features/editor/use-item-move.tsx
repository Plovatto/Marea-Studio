import { DRAGGED, paintOffset } from '@marea/blocks';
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
import { fitRange, measureFits, type Fit } from './item-fit.ts';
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
import { createGuideStore, ItemBar, ItemGuides, type Guides } from './item-overlay.tsx';
import { MoveHandle } from './move-handle.tsx';
import { clampOffset, isDrag, keyOffset, ORIGIN, sameOffset } from './part-move.ts';
import { measureElement, type Change, type Measured } from './part-place.ts';
import { useEdgeScroll } from './use-edge-scroll.ts';
import { usePartBox } from './use-part-box.ts';

const t = createTranslator(itemMove);

const DRAGGED_FLAG = DRAGGED.slice(1, -1);
const TOUCH_ACTION = 'touch-action';
const USER_SELECT = 'user-select';
const HOVER_GRACE_MS = 300;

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
  reports: boolean;
  x: number;
  y: number;
  last: { x: number; y: number; alt: boolean };
  dragged: boolean;
}

interface Burst {
  timer: number;
  at: number;
  text: string;
  last: Offset;
}

interface Fits {
  key: string;
  fits: Fit[];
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
  onAdopt: (ref: ItemRef) => void;
  compact: boolean;
  moving: boolean;
}

const settle = (value: number) => Math.round(value * 100) / 100;

function phoneItems(
  compact: boolean,
  moving: boolean,
  visible: ActiveItem | undefined,
  active: ActiveItem | undefined,
) {
  const shown = compact && !moving ? undefined : visible;
  return { shown, target: shown ?? (compact ? active : undefined) };
}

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
  onAdopt,
  compact,
  moving,
}: ItemMoveOptions) {
  const [picked, setPicked] = useState<ItemRef | null>(null);
  const [engaged, setEngaged] = useState(false);
  const [hovered, setHovered] = useState<ItemRef | null>(null);
  const [dragging, setDragging] = useState(false);
  const [guideStore] = useState(createGuideStore);
  const session = useRef<Session | null>(null);
  const burst = useRef<Burst | null>(null);
  const listening = useRef<AbortController | null>(null);
  const hoverTimer = useRef(0);
  const focusNext = useRef(false);
  const fitted = useRef<Fits | null>(null);
  const latest = useRef<{
    pointerEnded: (event: globalThis.PointerEvent) => void;
    stop: () => void;
    reconcile: () => void;
    dispose: () => void;
  }>({
    pointerEnded: () => undefined,
    stop: () => undefined,
    reconcile: () => undefined,
    dispose: () => undefined,
  });

  const active: ActiveItem | undefined =
    sectionOf(picked) === selectedId ? findItem(site, picked) : undefined;
  const stored = active ? storedOffset(active.section, active.itemId) : null;
  const moved = active ? Object.hasOwn(active.section.offsets, active.itemId) : false;
  const hover = sectionOf(hovered) === selectedId && hovered ? findItem(site, hovered) : undefined;
  const visible = hover ?? (engaged || moved ? active : undefined);
  const { shown, target } = phoneItems(compact, moving, visible, active);
  const shownMoved = shown ? Object.hasOwn(shown.section.offsets, shown.itemId) : false;
  const shownKey = shown ? `${shown.sectionId}.${shown.itemId}` : '';
  const activeKey = active ? `${active.sectionId}.${active.itemId}` : '';
  const shownSelector = shown ? itemSelector(shown) : null;
  const box = usePartBox(frame, shownSelector, width, layout);
  const edge = useEdgeScroll(frame, compact);

  const setGuides = (next: Guides | null) => {
    guideStore.set(next);
    setDragging(next !== null);
  };

  useEffect(() => {
    setPicked((current) => (current && current.sectionId !== selectedId ? null : current));
    setHovered((current) => (current && current.sectionId !== selectedId ? null : current));
    if (selectedId === null) focusNext.current = false;
  }, [selectedId]);

  useEffect(() => {
    const element = shownSelector ? frame.current?.querySelector<HTMLElement>(shownSelector) : null;
    if (!element) return undefined;
    element.style.setProperty(TOUCH_ACTION, 'none');
    return () => {
      element.style.removeProperty(TOUCH_ACTION);
    };
  }, [frame, shownSelector, layout, shownKey]);

  useEffect(() => {
    if (!focusNext.current || !active) return;
    focusNext.current = false;
    const element = frame.current?.querySelector<HTMLElement>(itemSelector(active));
    if (!element) return;
    element.tabIndex = -1;
    element.focus({ preventScroll: true });
  }, [frame, active, activeKey]);

  const stopListening = () => {
    edge.end();
    listening.current?.abort();
    listening.current = null;
  };

  const dropBurst = () => {
    fitted.current = null;
    const open = burst.current;
    if (!open) return;
    burst.current = null;
    window.clearTimeout(open.timer);
  };

  useEffect(() => {
    latest.current.reconcile();
  }, [stored?.x, stored?.y, stored?.layer, activeKey]);

  useEffect(
    () => () => {
      latest.current.dispose();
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

  const adopt = (ref: ItemRef) => {
    setPicked(ref);
    setEngaged(true);
    onAdopt(ref);
  };

  const pick = (ref: ItemRef | null, silent = true, engage = false) => {
    if (engage && ref) focusNext.current = true;
    if (sameItem(ref, picked)) {
      if (engage) setEngaged(true);
      return;
    }
    setPicked(ref);
    setEngaged(engage);
    const found = ref ? findItem(site, ref) : undefined;
    if (!silent && found) announce(t(locale, 'selected', { position: found.index + 1 }));
  };

  const hint = (ref: ItemRef) => {
    const found = findItem(site, ref);
    if (found) announce(t(locale, 'selected', { position: found.index + 1 }));
  };

  const closeBurst = (cancel: boolean) => {
    const open = burst.current;
    if (!open) return false;
    dropBurst();
    if (cancel) {
      cancelEdit();
      return true;
    }
    endEdit();
    announce(open.text);
    return true;
  };

  const rangeFor = (item: ActiveItem, element: HTMLElement, start: Offset) => {
    const key = `${activeKeyOf(item)}|${JSON.stringify({ ...item.section, offsets: null })}`;
    const cached = fitted.current;
    if (cached?.key === key) return fitRange(cached.fits, start);
    const section = element.closest<HTMLElement>('section.mb-section');
    const fits = section ? measureFits(section, item.index) : [];
    fitted.current = { key, fits };
    return fitRange(fits, start);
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
      measured: { ...measured, range: rangeFor(found, element, start) },
      origin: { left: outer.left, top: outer.top },
      pointer: event.pointerId,
      reports: false,
      x: event.clientX,
      y: event.clientY,
      last: { x: event.clientX, y: event.clientY, alt: false },
      dragged: false,
    };
    edge.begin();
    listen();
  };

  const finish = (keep: boolean) => {
    const current = session.current;
    if (!current) return;
    session.current = null;
    fitted.current = null;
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
        announce(placedText(item, current.current));
        return;
      }
    }
    paintOffset(current.element, current.start);
    if (!keep && item) announce(t(locale, 'cancelled', { position: item.index + 1 }));
  };

  const place = (current: Session) => {
    const { zoom, scale, rect, holder, range } = current.measured;
    const { last } = current;
    const raw = {
      ...current.start,
      x: Math.round(current.start.x + (last.x - current.x) / zoom / scale),
      y: Math.round(current.start.y + (last.y - current.y + edge.offset()) / zoom),
    };
    const placed = last.alt ? raw : snapOffset(current.start, raw, rect, holder, zoom, scale);
    current.current = clampOffset(placed, range);
    paintOffset(current.element, current.current);
    setGuides(guidesOf(current));
  };

  const drag = (current: Session, event: PointerEvent<HTMLElement>) => {
    current.last = { x: event.clientX, y: event.clientY, alt: event.altKey };
    place(current);
    edge.follow(event.clientY, () => {
      place(current);
    });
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

  latest.current = {
    pointerEnded: (event) => {
      if (session.current?.pointer === event.pointerId) finish(event.type === 'pointerup');
    },
    stop: () => {
      finish(false);
    },
    reconcile: () => {
      const current = session.current;
      if (current && active && sameItem(current.ref, active) && stored) {
        if (!sameOffset(current.start, stored)) {
          session.current = null;
          stopListening();
          setGuides(null);
          current.element.style.removeProperty(USER_SELECT);
          paintOffset(current.element, stored);
        }
      }
      const open = burst.current;
      if (open && (!stored || !sameOffset(open.last, stored))) {
        dropBurst();
        endEdit();
      }
    },
    dispose: () => {
      dropBurst();
      stopListening();
      window.clearTimeout(hoverTimer.current);
      const current = session.current;
      session.current = null;
      if (current) paintOffset(current.element, current.start);
    },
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
      if (event.pointerType === 'touch' && !sameItem(shown ?? null, ref)) return;
      closeBurst(false);
      begin(event, ref, target.closest('.mb-grid > li') ?? target);
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const current = session.current;
      if (current?.pointer !== event.pointerId) return;
      if (event.buttons !== 0) current.reports = true;
      if (current.reports && !current.touch && event.buttons === 0) {
        finish(current.dragged);
        return;
      }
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
    onPointerOver: (event: PointerEvent<HTMLElement>) => {
      if (event.pointerType === 'touch' || typing || session.current) return;
      const target = event.target as Element;
      if (target.closest('[data-edit-ui]')) {
        window.clearTimeout(hoverTimer.current);
        return;
      }
      const ref = itemUnder(site, target);
      window.clearTimeout(hoverTimer.current);
      if (sectionOf(ref ?? null) === selectedId && ref) {
        if (!sameItem(ref, hovered)) setHovered(ref);
        return;
      }
      hoverTimer.current = window.setTimeout(() => {
        setHovered(null);
      }, HOVER_GRACE_MS);
    },
    onPointerLeave: () => {
      window.clearTimeout(hoverTimer.current);
      hoverTimer.current = window.setTimeout(() => {
        setHovered(null);
      }, HOVER_GRACE_MS);
    },
  };

  const grab = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || !event.isPrimary || !shown) return;
    closeBurst(false);
    adopt(shown);
    begin(event, shown, event.currentTarget);
  };

  const stepTo = (next: Offset) => {
    if (!active || !stored) return;
    const element = frame.current?.querySelector<HTMLElement>(itemSelector(active));
    if (!element) return;
    const placed = clampOffset(next, rangeFor(active, element, stored));
    if (sameOffset(placed, stored)) return;
    const now = Date.now();
    const open = burst.current;
    if (open && now - open.at > BURST_MS) closeBurst(false);
    else if (!open) endEdit();
    if (!commit(active, placed, `${active.sectionId}.offsets.${active.itemId}`)) return;
    adopt(active);
    dropBurst();
    const timer = window.setTimeout(() => {
      closeBurst(false);
    }, BURST_MS);
    burst.current = { timer, at: now, text: placedText(active, placed), last: placed };
  };

  const keyDown = (event: KeyboardEvent, target: Element) => {
    if (!active || !stored || typing || event.altKey || event.ctrlKey || event.metaKey) {
      return false;
    }
    if (!sameItem(itemUnder(site, target) ?? null, active)) return false;
    const next = keyOffset(stored, event.key, event.shiftKey, ITEM_STEPS);
    if (!next) return false;
    event.preventDefault();
    stepTo(next);
    return true;
  };

  const nudgeBy = (dx: number, dy: number) => {
    if (stored) stepTo({ ...stored, x: stored.x + dx, y: stored.y + dy });
  };

  const openBar = (target: Element) => {
    const ref = itemUnder(site, target);
    if (!ref) return false;
    flushSync(() => {
      adopt(ref);
    });
    return true;
  };

  const layer = (step: LayerStep) => {
    if (!target) return;
    closeBurst(false);
    adopt(target);
    const current = storedOffset(target.section, target.itemId);
    const next = stepLayer(current.layer ?? 0, step);
    const params = {
      position: target.index + 1,
      layer: new Intl.NumberFormat(locale).format(next),
    };
    if (next === (current.layer ?? 0)) {
      announce(t(locale, 'layerEdge', params));
      return;
    }
    if (commit(target, withLayer(current, next))) announce(t(locale, 'layerDone', params));
  };

  const focusBar = () => {
    frame.current?.querySelector<HTMLElement>('[data-bar="item"] button[tabindex="0"]')?.focus();
  };

  const reset = () => {
    if (!target) return;
    closeBurst(false);
    adopt(target);
    const done = flushSync(() =>
      change((current) =>
        setItemOffset(current, target.sectionId, target.itemId, { ...ORIGIN, layer: 0 }),
      ),
    );
    if (!done) return;
    announce(t(locale, 'resetDone', { position: target.index + 1 }));
    frame.current?.querySelector<HTMLElement>('[data-bar="item"] button')?.focus();
  };

  const overlay = (
    <>
      <ItemGuides store={guideStore} />
      {shown && box && !typing && !compact ? (
        <ItemBar
          key={shownKey}
          locale={locale}
          position={shown.index + 1}
          box={box}
          frameWidth={width}
          moved={shownMoved}
          faded={dragging}
          onGrab={grab}
          onLayer={layer}
          onReset={reset}
        />
      ) : null}
      {shown && box && !typing && compact && moving ? (
        <MoveHandle key={shownKey} box={box} frameWidth={width} events={{ onPointerDown: grab }} />
      ) : null}
    </>
  );

  return {
    active,
    target,
    targetMoved: target ? Object.hasOwn(target.section.offsets, target.itemId) : false,
    barShown: shown !== undefined,
    layer,
    reset,
    nudgeBy,
    overlay,
    handlers,
    pick,
    hint,
    openBar,
    focusBar,
    at: (target: Element) => itemUnder(site, target),
    keyDown,
    escape,
    blur: () => {
      closeBurst(false);
    },
  };
}

const activeKeyOf = (item: ActiveItem) => `${item.sectionId}.${item.itemId}`;

export type ItemMove = ReturnType<typeof useItemMove>;
