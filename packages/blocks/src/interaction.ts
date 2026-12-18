import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react';

const CLICK_SLOP = 3;
const DRAG_MARK_MS = 300;

export const DRAGGED = '[data-dragged]';

export const CONTROL = '[data-control]';

const WORD = 2 ** 32;

export const randomWord = (word: Uint32Array<ArrayBuffer>) => crypto.getRandomValues(word);

export const randomUnit = () => (randomWord(new Uint32Array(1))[0] ?? 0) / WORD;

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
  start: (element: HTMLElement, event: PointerEvent) => void;
  move: (element: HTMLElement, dx: number, dy: number, event: PointerEvent) => void;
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
  const marked = useRef<HTMLElement | null>(null);
  const unmark = useTimeout();
  const clearMark = () => {
    clearTimeout(unmark.current);
    if (marked.current) delete marked.current.dataset.dragged;
    marked.current = null;
  };
  useEffect(() => {
    const held = marked;
    return () => {
      if (held.current) delete held.current.dataset.dragged;
    };
  }, []);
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
    if (marked.current) {
      clearTimeout(unmark.current);
      unmark.current = setTimeout(clearMark, DRAG_MARK_MS);
    }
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
      clearMark();
      steps.start(element, event);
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
        marked.current = event.currentTarget;
        event.currentTarget.dataset.dragged = '';
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      steps.move(event.currentTarget, ...distance, event);
    },
    onPointerUp: finish,
    onPointerCancel: finish,
    onLostPointerCapture: finish,
    onClickCapture: (event: MouseEvent<HTMLElement>) => {
      if (!moved.current) return;
      moved.current = false;
      clearMark();
      event.stopPropagation();
    },
  };
}
