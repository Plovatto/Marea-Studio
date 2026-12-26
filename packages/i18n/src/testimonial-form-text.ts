import { testimonialSend } from './catalogs/testimonial-send.ts';
import type { Locale } from './catalog.ts';
import { createTranslator } from './translator.ts';

const t = createTranslator(testimonialSend);

type FormTextKey = 'permissionLegend' | 'showName' | 'hideName';

export const testimonialFormTextFrom = (read: (key: FormTextKey) => string): string =>
  [read('permissionLegend'), read('showName'), read('hideName')].join('\n');

export const testimonialFormText = (lang: Locale): string =>
  testimonialFormTextFrom((key) => t(lang, key));
