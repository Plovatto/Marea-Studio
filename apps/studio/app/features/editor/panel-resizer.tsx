import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { PANEL_BIG_STEP, PANEL_MAX, PANEL_MIN, PANEL_STEP } from './layout-prefs.ts';

interface PanelResizerProps {
  label: string;
  width: number;
  onResize: (width: number) => void;
}

function keyboardWidth(key: string, width: number, big: boolean) {
  const step = big ? PANEL_BIG_STEP : PANEL_STEP;
  if (key === 'ArrowRight') return width + step;
  if (key === 'ArrowLeft') return width - step;
  if (key === 'Home') return PANEL_MIN;
  return key === 'End' ? PANEL_MAX : undefined;
}

export function PanelResizer({ label, width, onResize }: Readonly<PanelResizerProps>) {
  const handle = useRef<HTMLDivElement>(null);

  const onKeyDown = (event: KeyboardEvent) => {
    const next = keyboardWidth(event.key, width, event.shiftKey);
    if (next === undefined) return;
    event.preventDefault();
    onResize(next);
  };

  const onPointerDown = (event: PointerEvent) => {
    event.preventDefault();
    const left = handle.current?.parentElement?.getBoundingClientRect().left ?? 0;
    const move = (moved: globalThis.PointerEvent) => {
      onResize(moved.clientX - left);
    };
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
  };

  return (
    <div
      ref={handle}
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={width}
      aria-valuemin={PANEL_MIN}
      aria-valuemax={PANEL_MAX}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      className="absolute inset-y-0 -right-1 z-10 w-2 cursor-col-resize touch-none hover:bg-action focus-visible:bg-action focus-visible:outline-2 focus-visible:outline-ink"
    />
  );
}
