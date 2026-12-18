import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { PANEL_BIG_STEP, PANEL_STEP, type PanelRange } from './layout-prefs.ts';

interface PanelResizerProps {
  label: string;
  range: PanelRange;
  width: number;
  side: 'left' | 'right';
  onResize: (width: number, final: boolean) => void;
  onReset: () => void;
}

const SIGN = { left: 1, right: -1 } as const;

const panelOf = (handle: Element | null, side: 'left' | 'right') =>
  side === 'left' ? handle?.previousElementSibling : handle?.nextElementSibling;

const drawnWidth = (panel: Element | null | undefined) =>
  Math.round(panel?.getBoundingClientRect().width ?? 0);

function keyboardWidth(key: string, width: number, big: boolean, range: PanelRange, sign: number) {
  const step = (big ? PANEL_BIG_STEP : PANEL_STEP) * sign;
  if (key === 'ArrowRight') return width + step;
  if (key === 'ArrowLeft') return width - step;
  if (key === 'Home') return range.min;
  return key === 'End' ? range.max : undefined;
}

export function PanelResizer({
  label,
  range,
  width,
  side,
  onResize,
  onReset,
}: Readonly<PanelResizerProps>) {
  const start = useRef<{ x: number; width: number; last: number } | null>(null);
  const handle = useRef<HTMLDivElement>(null);
  const [drawn, setDrawn] = useState(0);
  const sign = SIGN[side];
  const current = drawn > 0 ? Math.min(width, drawn) : width;

  useEffect(() => {
    const panel = panelOf(handle.current, side);
    if (!panel) return;
    const measure = () => {
      setDrawn(drawnWidth(panel));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    return () => {
      observer.disconnect();
    };
  }, [side]);

  const onKeyDown = (event: KeyboardEvent) => {
    const next = keyboardWidth(event.key, current, event.shiftKey, range, sign);
    if (next === undefined) return;
    event.preventDefault();
    onResize(next, true);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    start.current = { x: event.clientX, width: current, last: width };
  };

  const onPointerMove = (event: PointerEvent) => {
    const drag = start.current;
    if (!drag) return;
    drag.last = drag.width + (event.clientX - drag.x) * sign;
    onResize(drag.last, false);
  };

  const end = () => {
    const drag = start.current;
    start.current = null;
    if (drag) onResize(drag.last, true);
  };

  return (
    <div
      ref={handle}
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={current}
      aria-valuemin={range.min}
      aria-valuemax={range.max}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onDoubleClick={onReset}
      className="relative z-[5] mx-[-3px] w-1.5 flex-none cursor-col-resize touch-none transition-colors hover:bg-[rgba(14,110,120,0.45)] active:bg-[rgba(14,110,120,0.45)] focus-visible:bg-[rgba(14,110,120,0.45)] focus-visible:outline-2 focus-visible:outline-ink"
    />
  );
}
