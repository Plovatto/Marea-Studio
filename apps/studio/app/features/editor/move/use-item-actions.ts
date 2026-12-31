import { createTranslator, itemMove, type Locale } from '@marea/i18n';
import type { Offset } from '@marea/schema';
import type { RefObject } from 'react';
import { flushSync } from 'react-dom';
import { setItemOffset } from '../shared/index.ts';
import {
  stepLayer,
  storedOffset,
  withLayer,
  type ActiveItem,
  type ItemRef,
  type LayerStep,
} from './item-move.ts';
import { ORIGIN } from './part-move.ts';
import type { Change } from './part-place.ts';

const t = createTranslator(itemMove);

interface ItemActionsOptions {
  frame: RefObject<HTMLElement | null>;
  locale: Locale;
  target: ActiveItem | undefined;
  announce: (message: string) => void;
  change: Change;
  commit: (item: ActiveItem, offset: Offset, editing?: string) => boolean;
  closeBurst: (cancel: boolean) => boolean;
  adopt: (ref: ItemRef) => void;
}

export function useItemActions({
  frame,
  locale,
  target,
  announce,
  change,
  commit,
  closeBurst,
  adopt,
}: Readonly<ItemActionsOptions>) {
  const layer = (step: LayerStep) => {
    if (!target) return;
    closeBurst(false);
    adopt(target);
    const current = storedOffset(target.section, target.itemId);
    const next = stepLayer(current.layer ?? 0, step);
    const params = {
      position: target.index + 1,
      layer: new Intl.NumberFormat(locale).format(next),
    };
    if (next === (current.layer ?? 0)) {
      announce(t(locale, 'layerEdge', params));
      return;
    }
    if (commit(target, withLayer(current, next))) announce(t(locale, 'layerDone', params));
  };

  const focusBar = () => {
    frame.current?.querySelector<HTMLElement>('[data-bar="item"] button[tabindex="0"]')?.focus();
  };

  const reset = () => {
    if (!target) return;
    closeBurst(false);
    adopt(target);
    const done = flushSync(() =>
      change((current) =>
        setItemOffset(current, target.sectionId, target.itemId, { ...ORIGIN, layer: 0 }),
      ),
    );
    if (!done) return;
    announce(t(locale, 'resetDone', { position: target.index + 1 }));
    frame.current?.querySelector<HTMLElement>('[data-bar="item"] button')?.focus();
  };

  return { layer, focusBar, reset };
}
