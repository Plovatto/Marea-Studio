import type { Locale } from '@marea/i18n';
import type { Offset, Site } from '@marea/schema';
import { useRef, type KeyboardEvent, type RefObject } from 'react';
import {
  BURST_MS,
  ITEM_STEPS,
  itemSelector,
  itemUnder,
  sameItem,
  type ActiveItem,
  type ItemRef,
} from './item-move.ts';
import { placedText } from './item-text.ts';
import { clampOffset, keyOffset, sameOffset, shiftOffset } from './part-move.ts';
import type { ItemFits } from './use-item-fits.ts';

interface Burst {
  timer: number;
  at: number;
  text: string;
  last: Offset;
}

interface ItemBurstOptions {
  frame: RefObject<HTMLElement | null>;
  site: Site;
  typing: boolean;
  locale: Locale;
  announce: (message: string) => void;
  endEdit: () => void;
  cancelEdit: () => void;
  active: ActiveItem | undefined;
  stored: Offset | null;
  fits: ItemFits;
  commit: (item: ActiveItem, offset: Offset, editing?: string) => boolean;
  adopt: (ref: ItemRef) => void;
}

export function useItemBurst({
  frame,
  site,
  typing,
  locale,
  announce,
  endEdit,
  cancelEdit,
  active,
  stored,
  fits,
  commit,
  adopt,
}: Readonly<ItemBurstOptions>) {
  const burst = useRef<Burst | null>(null);

  const dropBurst = () => {
    fits.clear();
    const open = burst.current;
    if (!open) return;
    burst.current = null;
    window.clearTimeout(open.timer);
  };

  const closeBurst = (cancel: boolean) => {
    const open = burst.current;
    if (!open) return false;
    dropBurst();
    if (cancel) {
      cancelEdit();
      return true;
    }
    endEdit();
    announce(open.text);
    return true;
  };

  const stepTo = (next: Offset) => {
    if (!active || !stored) return;
    const element = frame.current?.querySelector<HTMLElement>(itemSelector(active));
    if (!element) return;
    const placed = clampOffset(next, fits.rangeFor(active, element, stored));
    if (sameOffset(placed, stored)) return;
    const now = Date.now();
    const open = burst.current;
    if (open && now - open.at > BURST_MS) closeBurst(false);
    else if (!open) endEdit();
    if (!commit(active, placed, `${active.sectionId}.offsets.${active.itemId}`)) return;
    adopt(active);
    dropBurst();
    const timer = window.setTimeout(() => {
      closeBurst(false);
    }, BURST_MS);
    burst.current = { timer, at: now, text: placedText(locale, active, placed), last: placed };
  };

  const keyDown = (event: KeyboardEvent, target: Element) => {
    if (!active || !stored || typing || event.altKey || event.ctrlKey || event.metaKey) {
      return false;
    }
    if (!sameItem(itemUnder(site, target) ?? null, active)) return false;
    const next = keyOffset(stored, event.key, event.shiftKey, ITEM_STEPS);
    if (!next) return false;
    event.preventDefault();
    stepTo(next);
    return true;
  };

  const nudgeBy = (dx: number, dy: number) => {
    if (stored) stepTo(shiftOffset(stored, dx, dy));
  };

  return { burst, dropBurst, closeBurst, keyDown, nudgeBy };
}
