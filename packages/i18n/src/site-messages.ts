import { LANGUAGES } from '@marea/schema/values';
import type { Locale } from './catalog.ts';
import { blocks } from './catalogs/blocks.ts';
import { bookingSend } from './catalogs/booking-send.ts';
import { contactSend } from './catalogs/contact-send.ts';
import { newsletterSend } from './catalogs/newsletter-send.ts';
import { subscribe } from './catalogs/subscribe.ts';
import { testimonialSend } from './catalogs/testimonial-send.ts';
import { provideSiteMessages, type SiteMessages } from './site-texts.ts';

export const SITE_CATALOG_FILES = [
  'blocks.ts',
  'booking-send.ts',
  'contact-send.ts',
  'newsletter-send.ts',
  'subscribe.ts',
  'testimonial-send.ts',
] as const;

export const siteMessagesOf = (locale: Locale): SiteMessages => ({
  blocks: blocks.messages[locale],
  bookingSend: bookingSend.messages[locale],
  contactSend: contactSend.messages[locale],
  newsletterSend: newsletterSend.messages[locale],
  subscribe: subscribe.messages[locale],
  testimonialSend: testimonialSend.messages[locale],
});

export function provideAllSiteMessages() {
  for (const locale of LANGUAGES) provideSiteMessages(locale, siteMessagesOf(locale));
}
