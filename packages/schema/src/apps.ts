import { z } from 'zod';
import { APP_SECTION_TYPES, BILLING_CYCLES, HOSTED_APP_IDS } from './apps-rules.ts';
import { bookingConfig } from './booking.ts';
import { contactFormConfig } from './contact-form.ts';
import { cookieNoticeConfig } from './cookie-notice.ts';
import { couponConfig } from './coupon.ts';
import { id } from './fields.ts';
import { LIMITS } from './limits.ts';
import { locationConfig } from './location.ts';
import { mailingListConfig } from './newsletter.ts';
import type { sectionSchema } from './section.ts';
import { statisticsConfig } from './statistics.ts';
import { testimonialRequestConfig } from './testimonial-request.ts';
import { translationConfig } from './translation.ts';
import { whatsappConfig } from './whatsapp.ts';

const plansBilling = z
  .strictObject({
    cycle: z.enum(BILLING_CYCLES),
    annualDiscount: z.number().int().min(0).max(LIMITS.annualDiscount),
  })
  .refine((billing) => billing.cycle === 'ambos' || billing.annualDiscount === 0, {
    path: ['annualDiscount'],
    error: 'needs both billing cycles',
  });

const plansTrial = z.discriminatedUnion('on', [
  z.strictObject({ on: z.literal(false) }),
  z.strictObject({
    on: z.literal(true),
    days: z.number().int().min(1).max(LIMITS.trialDays),
    askCard: z.boolean(),
  }),
]);

export const plansConfig = z.strictObject({
  sectionId: id,
  billing: plansBilling,
  trial: plansTrial,
  rules: z.strictObject({
    reminder: z.boolean(),
    selfCancel: z.boolean(),
    planChange: z.boolean(),
  }),
});

export type PlansConfig = z.infer<typeof plansConfig>;

const entry = <C extends z.ZodType>(config: C) => z.strictObject({ enabled: z.boolean(), config });

export const apps = z.strictObject({
  plans: entry(plansConfig).optional(),
  location: entry(locationConfig).optional(),
  contact_form: entry(contactFormConfig).optional(),
  mailing_list: entry(mailingListConfig).optional(),
  testimonial_requests: entry(testimonialRequestConfig).optional(),
  booking: entry(bookingConfig).optional(),
  translation: entry(translationConfig).optional(),
  whatsapp: entry(whatsappConfig).optional(),
  cookie_notice: entry(cookieNoticeConfig).optional(),
  coupon: entry(couponConfig).optional(),
  statistics: entry(statisticsConfig).optional(),
});

export type Apps = z.infer<typeof apps>;

interface Hosted {
  apps: Apps;
  sections: z.infer<typeof sectionSchema>[];
}

export const missingAppSections = (site: Hosted): (string | number)[][] =>
  HOSTED_APP_IDS.flatMap((app) => {
    const config = site.apps[app]?.config;
    if (config === undefined) return [];
    const section = site.sections.find((candidate) => candidate.id === config.sectionId);
    return section?.type === APP_SECTION_TYPES[app] ? [] : [['apps', app, 'config', 'sectionId']];
  });
