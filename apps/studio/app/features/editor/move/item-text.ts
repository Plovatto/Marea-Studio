import { createTranslator, itemMove, type Locale } from '@marea/i18n';
import type { Offset } from '@marea/schema';
import type { ActiveItem } from './item-move.ts';

const t = createTranslator(itemMove);

export const placedText = (locale: Locale, item: ActiveItem, offset: Offset) => {
  const count = new Intl.NumberFormat(locale);
  return t(locale, 'placed', {
    position: item.index + 1,
    x: count.format(offset.x),
    y: count.format(offset.y),
    layer: count.format(offset.layer ?? 0),
  });
};
