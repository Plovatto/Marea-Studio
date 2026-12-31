import { useRef } from 'react';
import { fitRange, measureFits, type Fit } from './item-fit.ts';
import type { ActiveItem } from './item-move.ts';
import type { Offset } from '@marea/schema';

interface Fits {
  key: string;
  fits: Fit[];
}

export const activeKeyOf = (item: ActiveItem) => `${item.sectionId}.${item.itemId}`;

export function useItemFits() {
  const fitted = useRef<Fits | null>(null);

  const rangeFor = (item: ActiveItem, element: HTMLElement, start: Offset) => {
    const key = `${activeKeyOf(item)}|${JSON.stringify({ ...item.section, offsets: null })}`;
    const cached = fitted.current;
    if (cached?.key === key) return fitRange(cached.fits, start);
    const section = element.closest<HTMLElement>('section.mb-section');
    const fits = section ? measureFits(section, item.index) : [];
    fitted.current = { key, fits };
    return fitRange(fits, start);
  };

  const clear = () => {
    fitted.current = null;
  };

  return { rangeFor, clear };
}

export type ItemFits = ReturnType<typeof useItemFits>;
