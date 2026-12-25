import type { Locale } from '@marea/i18n';
import { APP_IDS, type AppId } from '@marea/schema';
import {
  quoted,
  tApps,
  tBooking,
  tContact,
  tCookieNotice,
  tCoupon,
  tLocation,
  tNewsletter,
  tStatistics,
  tTestimonials,
  tTranslation,
  tWhatsapp,
} from './labels.ts';

interface AppText {
  name: string;
  summary: string;
  steps: readonly string[];
}

type CardKey = 'name' | 'summary' | 'step1' | 'step2' | 'step3';

const cardOf =
  (t: (locale: Locale, key: CardKey) => string) =>
  (locale: Locale): AppText => ({
    name: t(locale, 'name'),
    summary: t(locale, 'summary'),
    steps: [t(locale, 'step1'), t(locale, 'step2'), t(locale, 'step3')],
  });

const APP_TEXTS: Record<AppId, (locale: Locale) => AppText> = {
  plans: (locale) => ({
    name: tApps(locale, 'plansName'),
    summary: tApps(locale, 'plansSummary'),
    steps: [
      tApps(locale, 'plansStep1'),
      tApps(locale, 'plansStep2'),
      `${tApps(locale, 'plansStep3')} (${quoted(tApps(locale, 'asaasOpen'))})`,
    ],
  }),
  location: cardOf(tLocation),
  contact_form: (locale) => {
    const card = cardOf(tContact)(locale);
    return { ...card, summary: `${card.summary} ${tContact(locale, 'notSent')}` };
  },
  mailing_list: cardOf(tNewsletter),
  testimonial_requests: cardOf(tTestimonials),
  booking: (locale) => {
    const card = cardOf(tBooking)(locale);
    return { ...card, summary: `${card.summary} ${tBooking(locale, 'note')}` };
  },
  translation: cardOf(tTranslation),
  whatsapp: cardOf(tWhatsapp),
  cookie_notice: cardOf(tCookieNotice),
  coupon: cardOf(tCoupon),
  statistics: cardOf(tStatistics),
};

export const appLines = (locale: Locale) =>
  APP_IDS.map((app) => {
    const { name, summary, steps } = APP_TEXTS[app](locale);
    return `${app}, shown as ${quoted(name)}: ${summary} ${steps.join(' ')}`;
  });
