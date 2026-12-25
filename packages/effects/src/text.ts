import { createTranslator, effects, type Locale } from '@marea/i18n';
import type { EffectCategory, EffectId } from './ids.ts';

const translate = createTranslator(effects);

export const effectName = (locale: Locale, id: EffectId) => translate(locale, `${id}.name`);

export const effectDescription = (locale: Locale, id: EffectId) =>
  translate(locale, `${id}.description`);

export const categoryName = (locale: Locale, category: EffectCategory) =>
  translate(locale, `category.${category}`);
