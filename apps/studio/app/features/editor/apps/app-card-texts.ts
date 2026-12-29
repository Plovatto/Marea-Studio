import {
  apps as appsCatalog,
  booking as bookingCatalog,
  contact as contactCatalog,
  cookieNotice as cookieNoticeCatalog,
  coupon as couponCatalog,
  createTranslator,
  location as locationCatalog,
  newsletter as newsletterCatalog,
  statistics as statisticsCatalog,
  testimonials as testimonialsCatalog,
  translation as translationCatalog,
  whatsapp as whatsappCatalog,
  type Locale,
} from '@marea/i18n';
import type { AppId } from '@marea/schema';

const t = createTranslator(appsCatalog);

type CardTexts = (locale: Locale, key: 'name' | 'summary') => string;

const CARD_TEXTS: Record<Exclude<AppId, 'plans'>, CardTexts> = {
  translation: createTranslator(translationCatalog),
  whatsapp: createTranslator(whatsappCatalog),
  location: createTranslator(locationCatalog),
  contact_form: createTranslator(contactCatalog),
  mailing_list: createTranslator(newsletterCatalog),
  testimonial_requests: createTranslator(testimonialsCatalog),
  booking: createTranslator(bookingCatalog),
  cookie_notice: createTranslator(cookieNoticeCatalog),
  coupon: createTranslator(couponCatalog),
  statistics: createTranslator(statisticsCatalog),
};

export function cardOf(locale: Locale, app: AppId) {
  if (app === 'plans') return { name: t(locale, 'plansName'), summary: t(locale, 'plansSummary') };
  const texts = CARD_TEXTS[app];
  return { name: texts(locale, 'name'), summary: texts(locale, 'summary') };
}
