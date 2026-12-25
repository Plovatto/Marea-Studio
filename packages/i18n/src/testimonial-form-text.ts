import { testimonialSend } from './catalogs/testimonial-send.ts';
import type { Locale } from './catalog.ts';
import { createTranslator } from './translator.ts';

const t = createTranslator(testimonialSend);

export const testimonialFormText = (lang: Locale): string =>
  [t(lang, 'permissionLegend'), t(lang, 'showName'), t(lang, 'hideName')].join('\n');
