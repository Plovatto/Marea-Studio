import type { Locale } from '@marea/i18n';
import type { PointerEvent, ReactNode } from 'react';
import type { ActiveItem, LayerStep } from './item-move.ts';
import { ItemBar, ItemGuides, type GuideStore } from './item-overlay.tsx';
import { MoveHandle } from './move-handle.tsx';
import type { Box } from './use-part-box.ts';

interface ItemControlsProps {
  store: GuideStore;
  shown: ActiveItem | undefined;
  box: Box | null;
  locale: Locale;
  width: number;
  typing: boolean;
  compact: boolean;
  moving: boolean;
  dragging: boolean;
  onGrab: (event: PointerEvent<HTMLElement>) => void;
  onLayer: (step: LayerStep) => void;
  onReset: () => void;
}

export function ItemControls({
  store,
  shown,
  box,
  locale,
  width,
  typing,
  compact,
  moving,
  dragging,
  onGrab,
  onLayer,
  onReset,
}: Readonly<ItemControlsProps>): ReactNode {
  const key = shown ? `${shown.sectionId}.${shown.itemId}` : '';
  const moved = shown ? Object.hasOwn(shown.section.offsets, shown.itemId) : false;
  return (
    <>
      <ItemGuides store={store} />
      {shown && box && !typing && !compact ? (
        <ItemBar
          key={key}
          locale={locale}
          position={shown.index + 1}
          box={box}
          frameWidth={width}
          moved={moved}
          faded={dragging}
          onGrab={onGrab}
          onLayer={onLayer}
          onReset={onReset}
        />
      ) : null}
      {shown && box && !typing && compact && moving ? (
        <MoveHandle key={key} box={box} frameWidth={width} events={{ onPointerDown: onGrab }} />
      ) : null}
    </>
  );
}
