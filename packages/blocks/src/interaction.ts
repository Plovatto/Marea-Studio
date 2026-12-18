import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react';

const CLICK_SLOP = 3;

export const DRAGGED = '[data-dragged]';

export const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useTimeout() {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    const pending = timer;
    return () => {
      clearTimeout(pending.current);
    };
  }, []);
  return timer;
}

interface DragSteps {
  start: (element: HTMLElement) => void;
  move: (element: HTMLElement, dx: number, dy: number) => void;
  end: (element: HTMLElement, dx: number, dy: number) => void;
}

interface Press {
  id: number;
  x: number;
  y: number;
  scale: number;
}

export function useDrag(steps: DragSteps, accepts: (event: PointerEvent) => boolean = () => true) {
  const press = useRef<Press | null>(null);
  const moved = useRef(false);
  const travel = (event: PointerEvent) => {
    const current = press.current;
    if (current?.id !== event.pointerId) return null;
    return [
      (event.clientX - current.x) / current.scale,
      (event.clientY - current.y) / current.scale,
    ] as const;
  };
  const finish = (event: PointerEvent<HTMLElement>) => {
    const distance = travel(event);
    press.current = null;
    if (distance) steps.end(event.currentTarget, ...distance);
  };
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0 || !accepts(event)) return;
      const element = event.currentTarget;
      const width = element.offsetWidth;
      press.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        scale: width > 0 ? element.getBoundingClientRect().width / width : 1,
      };
      moved.current = false;
      delete element.dataset.dragged;
      steps.start(element);
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const distance = travel(event);
      if (!distance) return;
      if (event.buttons % 2 === 0) {
        finish(event);
        return;
      }
      if (!moved.current) {
        if (Math.hypot(...distance) <= CLICK_SLOP) return;
        moved.current = true;
        event.currentTarget.dataset.dragged = '';
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      steps.move(event.currentTarget, ...distance);
    },
    onPointerUp: finish,
    onPointerCancel: finish,
    onClickCapture: (event: MouseEvent<HTMLElement>) => {
      if (!moved.current) return;
      moved.current = false;
      delete event.currentTarget.dataset.dragged;
      event.stopPropagation();
    },
  };
}
