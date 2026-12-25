import { useEffect, type RefObject } from 'react';
import { useLatest } from './use-latest.ts';

const GAP = 12;

export interface Anchor {
  top: number;
  height: number;
}

export function useLiftAbove(
  sheet: RefObject<HTMLElement | null>,
  anchor: Anchor | undefined,
  inset: number,
) {
  const latest = useLatest(anchor);

  useEffect(() => {
    const element = sheet.current;
    const scroller = element?.closest<HTMLElement>('[data-testid="canvas"]');
    const frame = element?.closest<HTMLElement>('[data-testid="frame"]');
    const target = latest.current;
    if (!element || !scroller || !frame || !target) return undefined;
    const sheetTop = element.getBoundingClientRect().top - GAP;
    const covered = Math.max(0, scroller.getBoundingClientRect().bottom - sheetTop);
    scroller.style.paddingBottom = `${String(Math.ceil(covered))}px`;
    const itemTop = frame.getBoundingClientRect().top + target.top;
    const overshoot = itemTop + target.height - sheetTop;
    const headroom = itemTop - (scroller.getBoundingClientRect().top + GAP);
    if (overshoot > 0 && typeof scroller.scrollBy === 'function')
      scroller.scrollBy({ top: Math.max(0, Math.min(overshoot, headroom)) });
    return () => {
      scroller.style.removeProperty('padding-bottom');
    };
  }, [sheet, latest, inset]);
}
