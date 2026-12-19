import { useLayoutEffect, useRef, type PointerEvent, type RefObject } from 'react';
import type { HoverAttributes } from './motion.ts';

type Follow = (box: DOMRect, x: number, y: number) => string;

const FOLLOW: Record<'inclinar' | 'magnetico', Follow> = {
  inclinar: (box, x, y) =>
    `perspective(900px) rotateX(${((0.5 - y / box.height) * 14).toFixed(2)}deg) rotateY(${((x / box.width - 0.5) * 16).toFixed(2)}deg) scale(1.03)`,
  magnetico: (box, x, y) =>
    `translate(${((x - box.width / 2) * 0.3).toFixed(1)}px, ${((y - box.height / 2) * 0.4).toFixed(1)}px)`,
};

const TARGETS = [
  ['data-hover-itens', '.mb-grid > *'],
  ['data-hover-botoes', '.mb-inner .mb-button'],
  ['data-hover-midia', '.mb-visual'],
] as const satisfies readonly (readonly [keyof HoverAttributes, string])[];

const FALLBACK_MS = 2000;

const isFollow = (hover: string | undefined): hover is keyof typeof FOLLOW =>
  hover === 'inclinar' || hover === 'magnetico';

export function usePointerFollow(hovers: HoverAttributes) {
  const last = useRef<HTMLElement | null>(null);
  const targets = TARGETS.flatMap(([attribute, selector]) => {
    const hover = hovers[attribute];
    return isFollow(hover) ? [{ selector, follow: FOLLOW[hover] }] : [];
  });
  if (targets.length === 0) return {};
  const release = () => {
    last.current?.style.removeProperty('--mb-follow');
    last.current?.style.removeProperty('--mb-glare');
    last.current = null;
  };
  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const origin = event.target instanceof Element ? event.target : null;
    for (const { selector, follow } of targets) {
      const element = origin?.closest<HTMLElement>(selector);
      if (element && event.currentTarget.contains(element)) {
        if (last.current !== element) release();
        const box = element.getBoundingClientRect();
        if (box.width === 0 || box.height === 0) return;
        const x = event.clientX - box.left;
        const y = event.clientY - box.top;
        element.style.setProperty('--mb-follow', follow(box, x, y));
        element.style.setProperty(
          '--mb-glare',
          `${((x / box.width) * 100).toFixed(1)}% ${((y / box.height) * 100).toFixed(1)}%`,
        );
        last.current = element;
        return;
      }
    }
    release();
  };
  return { onPointerMove, onPointerLeave: release };
}

export function useReveal(ref: RefObject<HTMLElement | null>, moving: boolean) {
  useLayoutEffect(() => {
    const element = ref.current;
    if (!moving || !element || typeof IntersectionObserver === 'undefined') return undefined;
    element.dataset.reveal = 'wait';
    let fallback: ReturnType<typeof setTimeout> | undefined;
    const settle = () => {
      clearTimeout(fallback);
      document.removeEventListener('visibilitychange', arm);
    };
    const reveal = () => {
      settle();
      observer.disconnect();
      delete element.dataset.reveal;
    };
    const arm = () => {
      if (fallback === undefined && document.visibilityState === 'visible') {
        fallback = setTimeout(reveal, FALLBACK_MS);
      }
    };
    const observer = new IntersectionObserver((entries) => {
      settle();
      if (entries.some((entry) => entry.isIntersecting)) reveal();
    });
    document.addEventListener('visibilitychange', arm);
    arm();
    observer.observe(element);
    return reveal;
  }, [ref, moving]);
}
