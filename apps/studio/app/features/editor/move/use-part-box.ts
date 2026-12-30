import { useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react';

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const LOOK = [
  'fontFamily',
  'fontSize',
  'fontStyle',
  'fontWeight',
  'lineHeight',
  'letterSpacing',
  'textAlign',
  'textTransform',
  'color',
  'backgroundColor',
  'borderRadius',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
] as const;

export function readLook(element: Element): CSSProperties {
  const computed = getComputedStyle(element);
  return Object.fromEntries(LOOK.map((key) => [key, computed[key]]));
}

const sameBox = (a: Box, b: Box) =>
  a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height;

export function measureBox(frame: HTMLElement, target: Element, base: number): Box {
  const outer = frame.getBoundingClientRect();
  const rect = target.getBoundingClientRect();
  const scale = outer.width / base || 1;
  return {
    left: Math.round((rect.left - outer.left) / scale),
    top: Math.round((rect.top - outer.top) / scale),
    width: Math.round(rect.width / scale),
    height: Math.round(rect.height / scale),
  };
}

export function usePartBox(
  frame: RefObject<HTMLElement | null>,
  selector: string | null,
  base: number,
  layout: string,
): Box | null {
  const [box, setBox] = useState<Box | null>(null);

  useLayoutEffect(() => {
    const host = frame.current;
    const first = selector && host ? host.querySelector(selector) : null;
    if (!host || !selector || !first) {
      setBox(null);
      return undefined;
    }
    const update = () => {
      const target = host.querySelector(selector);
      if (!target) return;
      const next = measureBox(host, target, base);
      setBox((old) => (old && sameBox(old, next) ? old : next));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(host);
    observer.observe(first);
    return () => {
      observer.disconnect();
    };
  }, [frame, selector, base, layout]);

  return box;
}
