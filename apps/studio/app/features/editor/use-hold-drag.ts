import { useEffect, useRef, type RefObject } from 'react';
import type { HeldPointer } from './use-long-press.ts';

const ATTEMPTS = 30;

export function useHoldDrag(frame: RefObject<HTMLElement | null>, enabled: boolean) {
  const live = useRef<HeldPointer | null>(null);
  const timer = useRef(0);

  useEffect(() => {
    if (!enabled) return undefined;
    const host = frame.current;
    const release = (event: PointerEvent) => {
      if (live.current?.id !== event.pointerId) return;
      live.current = null;
    };
    const block = (event: TouchEvent) => {
      if (live.current && event.cancelable) event.preventDefault();
    };
    window.addEventListener('pointerup', release, true);
    window.addEventListener('pointercancel', release, true);
    host?.addEventListener('touchmove', block, { passive: false });
    return () => {
      window.removeEventListener('pointerup', release, true);
      window.removeEventListener('pointercancel', release, true);
      host?.removeEventListener('touchmove', block);
      window.cancelAnimationFrame(timer.current);
      live.current = null;
    };
  }, [frame, enabled]);

  const hand = (pointer: HeldPointer) => {
    live.current = pointer;
    window.cancelAnimationFrame(timer.current);
    let left = ATTEMPTS;
    const attempt = () => {
      if (live.current?.id !== pointer.id) return;
      const handle = frame.current?.querySelector<HTMLElement>('[data-move-handle]');
      if (!handle) {
        left -= 1;
        if (left > 0) timer.current = window.requestAnimationFrame(attempt);
        return;
      }
      handle.dispatchEvent(
        new PointerEvent('pointerdown', {
          bubbles: true,
          cancelable: true,
          button: 0,
          pointerId: pointer.id,
          pointerType: 'touch',
          isPrimary: true,
          clientX: pointer.x,
          clientY: pointer.y,
        }),
      );
    };
    timer.current = window.requestAnimationFrame(attempt);
  };

  return { hand };
}
