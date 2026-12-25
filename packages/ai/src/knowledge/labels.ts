import {
  apps,
  assistant,
  booking,
  contact,
  cookieNotice,
  coupon,
  createTranslator,
  location,
  statistics,
  newsletter,
  testimonials,
  purpose,
  studio,
  templates,
  translation,
  whatsapp,
} from '@marea/i18n';

export const tStudio = createTranslator(studio);
export const tAssistant = createTranslator(assistant);
export const tApps = createTranslator(apps);
export const tCookieNotice = createTranslator(cookieNotice);
export const tCoupon = createTranslator(coupon);
export const tStatistics = createTranslator(statistics);
export const tContact = createTranslator(contact);
export const tLocation = createTranslator(location);
export const tNewsletter = createTranslator(newsletter);
export const tBooking = createTranslator(booking);

export const tTestimonials = createTranslator(testimonials);
export const tPurpose = createTranslator(purpose);
export const tTranslation = createTranslator(translation);
export const tWhatsapp = createTranslator(whatsapp);
export const tTemplates = createTranslator(templates);

export const quoted = (...labels: readonly string[]) =>
  labels.map((label) => `"${label}"`).join(', ');

export const path = (...labels: readonly string[]) =>
  labels.map((label) => `"${label}"`).join(' > ');
