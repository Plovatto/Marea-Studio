import type { Locale } from '@marea/i18n';
import type { EffectCategory } from './ids.ts';
import { EFFECTS, type EffectInfo } from './registry.ts';
import { effectDescription, effectName } from './text.ts';

export interface GalleryQuery {
  category?: EffectCategory | undefined;
  query?: string | undefined;
}

const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function searchEffects(
  locale: Locale,
  { category, query = '' }: GalleryQuery = {},
): EffectInfo[] {
  const needle = fold(query.trim());
  return EFFECTS.filter(
    (effect) =>
      (category === undefined || effect.category === category) &&
      (needle === '' ||
        fold(
          `${effect.id} ${effectName(locale, effect.id)} ${effectDescription(locale, effect.id)}`,
        ).includes(needle)),
  );
}
