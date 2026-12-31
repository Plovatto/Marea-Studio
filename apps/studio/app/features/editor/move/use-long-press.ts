import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react';
import { useLatest } from '../shared/index.ts';

const HOLD_MS = 450;
const SLOP = 10;
const CLICK_GRACE_MS = 700;

interface Press {
  pointer: number;
  x: number;
  y: number;
  target: Element;
  timer: number;
}

export interface HeldPointer {
  id: number;
  x: number;
  y: number;
}

export function useLongPress(
  enabled: boolean,
  onHold: (target: Element, pointer: HeldPointer) => void,
) {
  const hold = useLatest(onHold);
  const press = useRef<Press | null>(null);
  const swallow = useRef(0);

  const clear = () => {
    const current = press.current;
    if (!current) return;
    window.clearTimeout(current.timer);
    press.current = null;
  };

  useEffect(() => clear, []);

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    clear();
    const target = event.target as Element;
    if (!enabled || event.pointerType !== 'touch' || !event.isPrimary) return;
    if (target.closest('[data-edit-ui]')) return;
    const timer = window.setTimeout(() => {
      press.current = null;
      swallow.current = Date.now();
      hold.current(target, { id: event.pointerId, x: event.clientX, y: event.clientY });
    }, HOLD_MS);
    press.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, target, timer };
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const current = press.current;
    if (current?.pointer !== event.pointerId) return;
    if (Math.abs(event.clientX - current.x) + Math.abs(event.clientY - current.y) > SLOP) clear();
  };

  const onPointerEnd = (event: PointerEvent<HTMLElement>) => {
    if (press.current?.pointer === event.pointerId) clear();
  };

  const swallowClick = (event: MouseEvent) => {
    if (swallow.current === 0) return false;
    const recent = Date.now() - swallow.current < CLICK_GRACE_MS;
    swallow.current = 0;
    if (!recent) return false;
    event.preventDefault();
    event.stopPropagation();
    return true;
  };

  const onContextMenu = (event: MouseEvent) => {
    if (enabled && !(event.target as Element).closest('[data-edit-ui]')) event.preventDefault();
  };

  return {
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
      onContextMenu,
    },
    swallowClick,
  };
}
