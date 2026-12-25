import { CONTROL, DRAGGED, renderSite, type EditorView } from '@marea/blocks';
import { createTranslator, studio, type Locale } from '@marea/i18n';
import type { AnimationPart, Site } from '@marea/schema';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
} from 'react';
import { flushSync } from 'react-dom';
import { animationPartOf, partsOf } from './animation.ts';
import { useFreeCanvas, type FreeHandlers } from './free-canvas.tsx';
import { setHidden } from './items.ts';
import { DEVICE_WIDTHS, frameZoom, type Device } from './layout-prefs.ts';
import { NAV_ID } from './nav-selection.ts';
import { gestureOf, usePhoneEditing } from './phone-context.ts';
import {
  activePart,
  closestPart,
  focusTarget,
  itemPosition,
  PART_SELECTOR,
  partKey,
  partKind,
  partName,
  partRule,
  partSelector,
  partTab,
  partText,
  readPart,
  samePart,
  writePart,
  type PartRef,
  type SectionTab,
} from './part-edit.ts';
import { both, type ItemRef } from './item-move.ts';
import { PartLayer } from './part-layer.tsx';
import type { CloseResult } from './part-overlay.tsx';
import { readLook, usePartBox } from './use-part-box.ts';
import { useItemMove } from './use-item-move.tsx';
import { usePartMove } from './use-part-move.ts';
import { usePhoneCanvas } from './use-phone-canvas.tsx';

const t = createTranslator(studio);

const FLAT_FRAME =
  'rounded-2xl shadow-[0_30px_80px_rgba(20,18,30,0.22),0_0_0_1px_rgba(0,0,0,0.06)]';

const FRAME_CLASSES = {
  desktop: FLAT_FRAME,
  tablet: FLAT_FRAME,
  phone:
    'rounded-[36px] shadow-[0_30px_80px_rgba(20,18,30,0.22),0_0_0_1px_rgba(0,0,0,0.06),0_0_0_10px_#1b1a1f]',
} as const satisfies Record<Device, string>;

const OFFSCREEN_SKIP =
  '[&_.mb-section]:[content-visibility:auto] [&_.mb-section]:[contain-intrinsic-size:auto_720px] [&_[data-skipped]_*]:[animation-play-state:paused]';

const ZOOM_VAR = (zoom: number) => ({ '--frame-zoom': zoom }) as CSSProperties;

const SKIP_EVENT = 'contentvisibilityautostatechange';

const markSkipped = (event: Event) => {
  if (event.target instanceof HTMLElement && 'skipped' in event) {
    event.target.toggleAttribute('data-skipped', event.skipped === true);
  }
};

const FREE_OUTLINE =
  '[&_[data-free-picked]]:outline-2 [&_[data-free-picked]]:-outline-offset-2 [&_[data-free-picked]]:outline-[#0e6e78] [&_[data-free-picked]]:outline-solid';

const HIDE_EDITING = '[&_[data-free-picked=editing]]:invisible [&_[data-picked=editing]]:invisible';

const COMPACT_FRAME =
  'select-none [-webkit-touch-callout:none] [&_.mb-free[data-free-id]]:touch-auto!';

const DESKTOP_ROOT =
  'bg-cv bg-[radial-gradient(var(--marea-dot)_1px,transparent_1px)] bg-[length:18px_18px] px-6 pt-[26px] pb-[130px] [&_.mb-dock]:bottom-[calc(-130px/var(--frame-zoom,1))]!';

const COMPACT_ROOT = 'flex-1 overscroll-contain bg-surface';

const startWidth = (compact: boolean) => (compact ? window.innerWidth : 900);

const widthOf = (compact: boolean, device: Device, available: number) =>
  compact ? available : DEVICE_WIDTHS[device];

const zoomOf = (compact: boolean, device: Device, available: number) =>
  compact ? 1 : frameZoom(device, available);

const slackOf = (compact: boolean) => (compact ? 0 : 4);

const rootClass = (compact: boolean) => (compact ? COMPACT_ROOT : DESKTOP_ROOT);

const frameClass = (compact: boolean, device: Device) => (compact ? '' : FRAME_CLASSES[device]);

const PART_OUTLINE =
  '[&_[data-field]:hover]:outline-[1.5px] [&_[data-field]:hover]:outline-offset-4 [&_[data-field]:hover]:outline-[rgba(14,110,120,0.8)] [&_[data-field]:hover]:outline-dashed [&_[data-picked=true]]:outline-2 [&_[data-picked=true]]:outline-offset-[6px] [&_[data-picked=true]]:outline-[#0e6e78] [&_[data-picked=true]]:outline-dashed';

interface CanvasProps {
  locale: Locale;
  site: Site;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  device: Device;
  onZoom: (zoom: number) => void;
  change: (operation: (site: Site) => Site, editing?: string) => boolean;
  endEdit: () => void;
  cancelEdit: () => void;
  announce: (message: string) => void;
  flash: (message: string) => void;
  onTab: (sectionId: string, tab: SectionTab, part?: AnimationPart) => void;
  onPick: (sectionId: string, tab: SectionTab, part: AnimationPart | undefined) => void;
  frame: RefObject<HTMLDivElement | null>;
  picked: PartRef | null;
  onPicked: (ref: PartRef | null) => void;
  free: FreeHandlers;
  compact?: boolean | undefined;
}

export function Canvas({
  locale,
  site,
  selectedId,
  onSelect,
  device,
  onZoom,
  change,
  endEdit,
  cancelEdit,
  announce,
  flash,
  onTab,
  onPick,
  frame,
  picked,
  onPicked: setPicked,
  free,
  compact = false,
}: Readonly<CanvasProps>) {
  const root = useRef<HTMLDivElement>(null);
  const pointer = useRef(false);
  const takeFocus = useRef(false);
  const [available, setAvailable] = useState(() => startWidth(compact));
  const [look, setLook] = useState<CSSProperties | null>(null);
  const zoom = zoomOf(compact, device, available);
  const frameWidth = widthOf(compact, device, available);
  const section = site.sections.find((entry) => entry.id === selectedId);
  const part = activePart(picked, section);
  const editing = part !== null && look !== null;
  const text = part ? partText(site, part) : undefined;
  const rule = part ? partRule(site, part) : undefined;
  const hintId = useId();
  const freeHintId = useId();
  const { move, slot } = usePhoneEditing(compact);
  const kind = move?.kind ?? null;
  const gesture = gestureOf(move, change, endEdit, cancelEdit);
  const freeCanvas = useFreeCanvas({
    locale,
    frame,
    width: frameWidth,
    hintId: freeHintId,
    free,
    change: gesture.change,
    endEdit: gesture.end,
    cancelEdit: gesture.cancel,
    announce,
    compact,
    moving: kind === 'free',
  });
  const barred = part !== null && partKind(part) !== 'items';
  const motionPart = part ? animationPartOf(part) : undefined;
  const animates = section && motionPart ? partsOf(section).includes(motionPart) : false;
  const layout = [
    zoom,
    site.sections.map((entry) => entry.id).join(),
    section?.items.map((entry) => entry.id).join(),
    JSON.stringify(section?.offsets),
  ].join('|');
  const box = usePartBox(frame, part && barred ? partSelector(part) : null, frameWidth, layout);

  const view = useMemo<EditorView>(
    () => ({
      selectedId,
      hintId,
      picked: part ? { field: part.field, item: part.itemId, line: part.line, editing } : null,
      free: freeCanvas.view,
      freePicked: freeCanvas.freePicked,
    }),
    [selectedId, hintId, part, editing, freeCanvas.view, freeCanvas.freePicked],
  );
  const page = useMemo(() => renderSite(site, site.i18n.main, view), [site, view]);

  const nameOf = (ref: PartRef) =>
    partName(locale, ref, ref.itemId === undefined ? undefined : itemPosition(site, ref));

  const moving = usePartMove({
    frame,
    width: frameWidth,
    section,
    part,
    box,
    locale,
    nameOf,
    announce,
    change: gesture.change,
    endEdit: gesture.end,
    autoScroll: compact,
  });

  const clearOthers = (ref: ItemRef) => {
    free.pick(null);
    if (part && !(part.sectionId === ref.sectionId && part.itemId === ref.itemId)) setPicked(null);
  };

  const items = useItemMove({
    frame,
    width: frameWidth,
    site,
    selectedId,
    layout,
    typing: look !== null,
    locale,
    announce,
    change: gesture.change,
    endEdit: gesture.end,
    cancelEdit: gesture.cancel,
    onSelect,
    onAdopt: clearOthers,
    compact,
    moving: kind === 'item',
  });

  useEffect(() => {
    root.current
      ?.querySelector('header.mb-header')
      ?.toggleAttribute('data-selected', selectedId === NAV_ID);
  }, [selectedId]);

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
  }, [part]);

  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      setAvailable((current) =>
        Math.abs(element.clientWidth - current) > slackOf(compact) ? element.clientWidth : current,
      );
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    onZoom(zoom);
  }, [zoom, onZoom]);

  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    element.addEventListener(SKIP_EVENT, markSkipped, true);
    return () => {
      element.removeEventListener(SKIP_EVENT, markSkipped, true);
    };
  }, [frame]);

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

  const act = (ref: PartRef) => {
    if (partKind(ref) === 'text') startEdit(ref);
    else onTab(ref.sectionId, partTab(ref));
  };

  const pickPart = (ref: PartRef, id: string | null) => {
    if (id !== selectedId) onSelect(id);
    if (!samePart(ref, part)) {
      takeFocus.current = true;
      choose(ref);
    } else if (partKind(ref) === 'text') {
      startEdit(ref);
    } else {
      onSelect(null);
    }
  };

  const down = both(freeCanvas.handlers.onPointerDown, items.handlers.onPointerDown);

  const { press, intercept, onPointerDown, handle, sheet } = usePhoneCanvas({
    frameWidth,
    box,
    down,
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
  });

  const pick = (event: MouseEvent) => {
    pointer.current = false;
    const target = event.target as Element;
    if (target.closest('[data-edit-ui]') || target.closest(CONTROL)) return;
    if (intercept(event)) return;
    const dragged = target.closest<HTMLElement>(DRAGGED);
    if (dragged) {
      delete dragged.dataset.dragged;
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    event.preventDefault();
    const under = items.at(target);
    if (!under) items.pick(null);
    if (freeCanvas.click(target)) return;
    const sectionElement = target.closest('section.mb-section');
    const id = sectionElement?.id ?? (target.closest('header.mb-header') ? NAV_ID : null);
    const element = sectionElement ? closestPart(target) : null;
    const ref = element ? readPart(element) : undefined;
    if (ref) {
      pickPart(ref, id);
      return;
    }
    if (under && id !== selectedId) items.pick(under, false, true);
    if (part && id === selectedId) {
      setPicked(null);
      return;
    }
    onSelect(id === selectedId ? null : id);
  };

  const onDoubleClick = (event: MouseEvent) => {
    const target = event.target as Element;
    if (target.closest('[data-edit-ui]') || !target.closest('section.mb-section')) return;
    if (freeCanvas.doubleClick(target)) return;
    const element = closestPart(target);
    const ref = element ? readPart(element) : undefined;
    if (ref) startEdit(ref);
  };

  const focusBar = () => {
    frame.current?.querySelector<HTMLElement>('[role="toolbar"] button[tabindex="0"]')?.focus();
  };

  const reachBar = (target: Element) => {
    if (items.at(target)) {
      items.openBar(target);
      items.focusBar();
      return true;
    }
    if (!part) return false;
    focusBar();
    return true;
  };

  const pressDelete = (ref: PartRef) => {
    if (ref.sectionId !== selectedId) onSelect(ref.sectionId);
    if (ref.sectionId !== selectedId || !samePart(ref, part)) choose(ref);
    else remove(ref);
  };

  const release = (target: Element, current: PartRef) => {
    if (target.closest('[role="toolbar"]')) focusPart(current);
    else setPicked(null);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    pointer.current = false;
    if (freeCanvas.keyDown(event)) return;
    const target = event.target as Element;
    if (event.key === 'Escape' && items.escape()) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (event.key === 'Escape' && items.active) items.pick(null);
    if (event.key === 'F10' && event.altKey && reachBar(target)) {
      event.preventDefault();
      return;
    }
    if (event.key === 'Escape' && part) {
      event.preventDefault();
      event.stopPropagation();
      release(target, part);
      return;
    }
    if (target.closest('[data-edit-ui]')) return;
    if (items.keyDown(event, target)) return;
    const element = closestPart(target);
    const ref = element ? readPart(element) : undefined;
    if (!ref || moving.nudge.onKeyDown(event, ref)) return;
    if (event.key === 'Enter' || event.key === 'F2') {
      event.preventDefault();
      act(ref);
    } else if (event.key === 'Delete') {
      event.preventDefault();
      pressDelete(ref);
    }
  };

  const onFocus = (event: FocusEvent) => {
    if (free.quiet.current) return;
    if (freeCanvas.focus(event.target, pointer.current)) return;
    const element = pointer.current ? null : closestPart(event.target);
    const ref = element ? readPart(element) : undefined;
    if (!ref || samePart(ref, part)) return;
    if (ref.sectionId !== selectedId) onSelect(ref.sectionId);
    choose(ref);
    if (ref.itemId !== undefined) items.hint({ sectionId: ref.sectionId, itemId: ref.itemId });
  };

  return (
    <div
      ref={root}
      data-testid="canvas"
      role="presentation"
      onMouseDownCapture={() => {
        pointer.current = true;
      }}
      onClickCapture={pick}
      onDoubleClick={onDoubleClick}
      onKeyDown={onKeyDown}
      onKeyUp={() => {
        moving.nudge.onKeyUp();
        freeCanvas.keyUp();
      }}
      onBlur={() => {
        moving.nudge.onBlur();
        freeCanvas.blur();
        items.blur();
      }}
      {...freeCanvas.handlers}
      onContextMenu={press.handlers.onContextMenu}
      onPointerDown={onPointerDown}
      onPointerMove={both(
        both(freeCanvas.handlers.onPointerMove, items.handlers.onPointerMove),
        press.handlers.onPointerMove,
      )}
      onPointerUp={both(
        both(freeCanvas.handlers.onPointerUp, items.handlers.onPointerUp),
        press.handlers.onPointerUp,
      )}
      onPointerCancel={both(
        both(freeCanvas.handlers.onPointerCancel, items.handlers.onPointerCancel),
        press.handlers.onPointerCancel,
      )}
      onLostPointerCapture={both(
        freeCanvas.handlers.onLostPointerCapture,
        items.handlers.onLostPointerCapture,
      )}
      onDragStart={both(freeCanvas.handlers.onDragStart, items.handlers.onDragStart)}
      onPointerOver={items.handlers.onPointerOver}
      onPointerLeave={items.handlers.onPointerLeave}
      onFocusCapture={onFocus}
      className={`relative flex min-h-0 overflow-auto [scrollbar-color:var(--marea-line-strong)_transparent] [scrollbar-width:thin] ${rootClass(compact)} [&_[data-selected]]:-outline-offset-2 [&_[data-selected]]:outline-2 [&_[data-selected]]:outline-[#0e6e78] [&_[data-selected]]:outline-solid ${PART_OUTLINE} ${FREE_OUTLINE} ${compact ? '' : HIDE_EDITING}`}
    >
      <span id={hintId} className="sr-only">
        {t(locale, 'partHint')}
      </span>
      <span id={freeHintId} className="sr-only">
        {t(locale, 'freeHint')}
      </span>
      <div
        ref={frame}
        data-testid="frame"
        className={`relative mx-auto flex-none self-start overflow-clip bg-surface ${OFFSCREEN_SKIP} ${frameClass(compact, device)} ${compact ? COMPACT_FRAME : ''}`}
        style={{ width: frameWidth, zoom, ...ZOOM_VAR(zoom) }}
      >
        {page}
        {part ? (
          <PartLayer
            locale={locale}
            part={part}
            name={nameOf(part)}
            box={moving.box ?? box}
            text={text}
            rule={rule}
            look={look}
            onEdit={() => {
              startEdit(part);
            }}
            onTexts={() => {
              onTab(part.sectionId, 'texts');
            }}
            onAnimate={
              animates && motionPart
                ? () => {
                    onTab(part.sectionId, 'animation', motionPart);
                  }
                : undefined
            }
            move={moving.move}
            onRemove={() => {
              remove(part);
            }}
            onText={(value) => {
              change((current) => writePart(current, part, value), partKey(part));
            }}
            onClose={finishEdit}
            compact={compact}
          />
        ) : null}
        {handle}
        {items.overlay}
        {freeCanvas.overlay}
      </div>
      {sheet}
    </div>
  );
}
