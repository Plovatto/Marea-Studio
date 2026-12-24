import { createTranslator, itemMove, studio, type Locale } from '@marea/i18n';
import { useSyncExternalStore, type PointerEvent, type ReactNode } from 'react';
import { BarButton, FloatingBar, useBarSlots } from './floating-bar.tsx';
import type { LayerStep } from './item-move.ts';
import type { Box } from './use-part-box.ts';

const t = createTranslator(itemMove);
const shell = createTranslator(studio);

const HALF_BAR = 150;
const BAR_ROOM = 48;

interface GuideLine {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Guides {
  vertical: GuideLine[];
  horizontal: GuideLine[];
}

const ICONS: Record<LayerStep, string> = {
  forward: 'M8 3l4 5H9v5H7V8H4z',
  backward: 'M8 13l-4-5h3V3h2v5h3z',
  front: 'M3 2h10v1.5H3zM8 5l4 5H9v4H7v-4H4z',
  back: 'M3 12.5h10V14H3zM8 11l-4-5h3V2h2v4h3z',
};

const STEPS = ['forward', 'backward', 'front', 'back'] as const satisfies readonly LayerStep[];

function Icon({ step }: Readonly<{ step: LayerStep }>) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <path d={ICONS[step]} />
    </svg>
  );
}

export interface GuideStore {
  get: () => Guides | null;
  set: (next: Guides | null) => void;
  subscribe: (listener: () => void) => () => void;
}

export function createGuideStore(): GuideStore {
  let value: Guides | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (next) => {
      value = next;
      for (const listener of listeners) listener();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export function ItemGuides({ store }: Readonly<{ store: GuideStore }>): ReactNode {
  const guides = useSyncExternalStore(store.subscribe, store.get, () => null);
  if (!guides) return null;
  return (
    <div data-edit-ui aria-hidden="true" className="pointer-events-none absolute inset-0 z-[13]">
      {[...guides.vertical, ...guides.horizontal].map((line) => (
        <span
          key={`${String(line.left)}.${String(line.top)}.${String(line.width)}`}
          className="absolute bg-[#e5367d]"
          style={line}
        />
      ))}
    </div>
  );
}

interface ItemBarProps {
  locale: Locale;
  position: number;
  box: Box;
  frameWidth: number;
  moved: boolean;
  faded: boolean;
  onGrab: (event: PointerEvent<HTMLElement>) => void;
  onLayer: (step: LayerStep) => void;
  onReset: () => void;
}

export function ItemBar({
  locale,
  position,
  box,
  frameWidth,
  moved,
  faded,
  onGrab,
  onLayer,
  onReset,
}: Readonly<ItemBarProps>) {
  const slot = useBarSlots([...STEPS, ...(moved ? ['reset'] : [])]);
  const below = box.top < BAR_ROOM;
  const center = Math.min(Math.max(box.left + box.width / 2, HALF_BAR), frameWidth - HALF_BAR);

  return (
    <FloatingBar
      marker="item"
      label={t(locale, 'bar', { position })}
      style={{
        left: center,
        top: below ? box.top + box.height : box.top,
        opacity: faded ? 0 : 1,
        transform: below ? 'translate(-50%, 8px)' : 'translate(-50%, calc(-100% - 8px))',
      }}
    >
      <span
        data-grip
        aria-hidden="true"
        title={shell(locale, 'partMoveHint')}
        onPointerDown={onGrab}
        className="inline-flex h-[30px] cursor-grab touch-none items-center rounded-lg bg-[rgba(255,255,255,0.12)] px-2.5 text-xs font-semibold text-white select-none active:cursor-grabbing"
      >
        ✥ {shell(locale, 'partMove')}
      </span>
      {STEPS.map((step) => (
        <BarButton
          key={step}
          label={t(locale, step)}
          title={t(locale, step)}
          {...slot(step)}
          onClick={() => {
            onLayer(step);
          }}
        >
          <Icon step={step} />
        </BarButton>
      ))}
      {moved ? (
        <BarButton label={t(locale, 'reset')} {...slot('reset')} onClick={onReset}>
          {t(locale, 'reset')}
        </BarButton>
      ) : null}
    </FloatingBar>
  );
}
