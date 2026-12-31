import { testimonialSend } from './catalogs/testimonial-send.ts';
import type { Locale } from './catalog.ts';
import { testimonialFormTextFrom } from './testimonial-form-text-from.ts';
import { createTranslator } from './translator.ts';

const t = createTranslator(testimonialSend);

export const testimonialFormText = (lang: Locale): string =>
  testimonialFormTextFrom((key) => t(lang, key));
