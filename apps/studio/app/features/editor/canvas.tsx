import { createTranslator, studio, type Locale } from '@marea/i18n';
import type { AnimationPart, Site } from '@marea/schema';
import { useRef, useState, type CSSProperties, type RefObject } from 'react';
import { useCanvasEditing } from './canvas/use-canvas-editing.ts';
import { useCanvasEvents } from './canvas/use-canvas-events.ts';
import { useCanvasFrame } from './canvas/use-canvas-frame.ts';
import { usePartActions } from './canvas/use-part-actions.ts';
import { pointerHandlers } from './canvas/pointer-handlers.ts';
import type { FreeHandlers } from './free/index.ts';
import {
  both,
  PartLayer,
  partKey,
  writePart,
  type PartRef,
  type SectionTab,
} from './move/index.ts';
import { usePhoneCanvas } from './phone/index.ts';
import type { Device } from './shared/index.ts';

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

const FREE_OUTLINE =
  '[&_[data-free-picked]]:outline-2 [&_[data-free-picked]]:-outline-offset-2 [&_[data-free-picked]]:outline-[#0e6e78] [&_[data-free-picked]]:outline-solid';

const HIDE_EDITING = '[&_[data-free-picked=editing]]:invisible [&_[data-picked=editing]]:invisible';

const COMPACT_FRAME =
  'select-none [-webkit-touch-callout:none] [&_.mb-free[data-free-id]]:touch-auto!';

const DESKTOP_ROOT =
  'bg-cv bg-[radial-gradient(var(--marea-dot)_1px,transparent_1px)] bg-[length:18px_18px] px-6 pt-[26px] pb-[130px] [&_.mb-dock]:bottom-[calc(-130px/var(--frame-zoom,1))]!';

const COMPACT_ROOT = 'flex-1 overscroll-contain bg-surface';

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
  const pointer = useRef(false);
  const { root, zoom, frameWidth } = useCanvasFrame({ compact, device, onZoom, selectedId, frame });
  const [look, setLook] = useState<CSSProperties | null>(null);
  const {
    part,
    text,
    rule,
    barred,
    motionPart,
    animates,
    box,
    page,
    hintId,
    freeHintId,
    nameOf,
    freeCanvas,
    moving,
    items,
    move,
    slot,
  } = useCanvasEditing({
    locale,
    site,
    frame,
    frameWidth,
    zoom,
    selectedId,
    onSelect,
    picked,
    setPicked,
    look,
    free,
    change,
    endEdit,
    cancelEdit,
    announce,
    compact,
  });

  const actions = usePartActions({
    locale,
    site,
    frame,
    selectedId,
    onSelect,
    onPick,
    change,
    endEdit,
    cancelEdit,
    announce,
    flash,
    free,
    items,
    part,
    setPicked,
    setLook,
    pointer,
    nameOf,
  });
  const { choose, startEdit, finishEdit, remove } = actions;

  const { press, intercept, onPointerDown, handle, sheet } = usePhoneCanvas({
    frameWidth,
    box,
    down: both(freeCanvas.handlers.onPointerDown, items.handlers.onPointerDown),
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

  const events = useCanvasEvents({
    frame,
    selectedId,
    onSelect,
    onTab,
    part,
    setPicked,
    pointer,
    quiet: free.quiet,
    items,
    freeCanvas,
    moving,
    actions,
    intercept,
  });

  return (
    <div
      ref={root}
      data-testid="canvas"
      role="presentation"
      onMouseDownCapture={() => {
        pointer.current = true;
      }}
      onClickCapture={events.onClickCapture}
      onDoubleClick={events.onDoubleClick}
      onKeyDown={events.onKeyDown}
      onKeyUp={() => {
        moving.nudge.onKeyUp();
        freeCanvas.keyUp();
      }}
      onBlur={() => {
        moving.nudge.onBlur();
        freeCanvas.blur();
        items.blur();
      }}
      {...pointerHandlers(freeCanvas.handlers, items.handlers, press.handlers)}
      onPointerDown={onPointerDown}
      onFocusCapture={events.onFocusCapture}
      className={`relative flex min-h-0 overflow-auto ${rootClass(compact)} [&_[data-selected]]:-outline-offset-2 [&_[data-selected]]:outline-2 [&_[data-selected]]:outline-[#0e6e78] [&_[data-selected]]:outline-solid ${PART_OUTLINE} ${FREE_OUTLINE} ${compact ? '' : HIDE_EDITING}`}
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
