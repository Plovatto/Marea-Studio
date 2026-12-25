import { z } from 'zod';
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

export const HOSTED_APP_IDS = [
  'plans',
  'location',
  'contact_form',
  'mailing_list',
  'testimonial_requests',
  'booking',
] as const;

export type HostedAppId = (typeof HOSTED_APP_IDS)[number];

const SITE_WIDE_APP_IDS = ['whatsapp', 'cookie_notice', 'coupon', 'statistics'] as const;

export type SiteWideAppId = (typeof SITE_WIDE_APP_IDS)[number];

export const APP_IDS = [...HOSTED_APP_IDS, 'translation', ...SITE_WIDE_APP_IDS] as const;

export type AppId = (typeof APP_IDS)[number];

export const isHostedApp = (app: AppId): app is HostedAppId =>
  HOSTED_APP_IDS.some((hosted) => hosted === app);

export const isSiteWideApp = (app: AppId): app is SiteWideAppId =>
  SITE_WIDE_APP_IDS.some((wide) => wide === app);

export const APP_SECTION_TYPES = {
  plans: 'pricing',
  location: 'map',
  contact_form: 'contact',
  mailing_list: 'newsletter',
  testimonial_requests: 'testimonials',
  booking: 'booking',
} as const satisfies Record<HostedAppId, string>;

const APP_ONLY_SECTIONS = {
  contact: 'contact_form',
  newsletter: 'mailing_list',
  booking: 'booking',
} as const satisfies Partial<Record<string, HostedAppId>>;

const appOfSection = (type: string): HostedAppId | undefined =>
  Object.entries(APP_ONLY_SECTIONS).find(([only]) => only === type)?.[1];

export const isAppOnlyApp = (app: string): boolean =>
  Object.values<string>(APP_ONLY_SECTIONS).includes(app);

export const BILLING_CYCLES = ['mensal', 'anual', 'ambos'] as const;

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

export const hostsSection = (apps: Apps, app: HostedAppId, sectionId: string): boolean => {
  const entry = apps[app];
  return entry?.enabled === true && entry.config.sectionId === sectionId;
};

const STANDING_FORM_APPS = [
  'testimonial_requests',
  'booking',
] as const satisfies readonly HostedAppId[];

export const isStandingFormApp = (app: string): app is (typeof STANDING_FORM_APPS)[number] =>
  STANDING_FORM_APPS.some((standing) => standing === app);

interface AppSectionView {
  id: string;
  type: string;
  hide?: object;
}

const awaitsOwner = (apps: Apps, app: HostedAppId): boolean =>
  app === 'booking' && apps.booking?.config.ownerSaved !== true;

export const isDeadAppSection = (apps: Apps, section: AppSectionView): boolean => {
  const app = appOfSection(section.type);
  if (app === undefined) return false;
  if (!hostsSection(apps, app, section.id) || awaitsOwner(apps, app)) return true;
  return (
    isStandingFormApp(app) &&
    section.hide !== undefined &&
    'itens' in section.hide &&
    section.hide.itens === true
  );
};

export const hostsLiveForm = (site: Hosted, app: HostedAppId): boolean => {
  const entry = site.apps[app];
  if (entry?.enabled !== true) return false;
  const section = site.sections.find((candidate) => candidate.id === entry.config.sectionId);
  if (section?.type !== APP_SECTION_TYPES[app] || section.hidden) return false;
  if (awaitsOwner(site.apps, app)) return false;
  return !('itens' in section.hide && section.hide.itens === true);
};

export const planFitsApp = (plan: { price: { type: string }; period: string }): boolean =>
  plan.price.type === 'amount' && plan.period === 'month';

export const yearlyAmountMinor = (monthlyMinor: number, discountPercent: number): number =>
  Math.round((monthlyMinor * 12 * (100 - discountPercent)) / 100);

export const SUBSCRIPTION_CYCLES = ['month', 'year'] as const;

export type SubscriptionCycle = (typeof SUBSCRIPTION_CYCLES)[number];

const CYCLES_OF_BILLING = {
  mensal: ['month'],
  anual: ['year'],
  ambos: ['month', 'year'],
} as const satisfies Record<(typeof BILLING_CYCLES)[number], readonly SubscriptionCycle[]>;

export const billingCycles = (
  cycle: (typeof BILLING_CYCLES)[number],
): readonly SubscriptionCycle[] => CYCLES_OF_BILLING[cycle];

export const SUBSCRIPTION_CURRENCY = 'BRL';

interface PricedPlan {
  period: string;
  price: { type: string; amount_minor?: number; currency?: string };
}

export function planAmountMinor(
  plan: PricedPlan,
  billing: PlansConfig['billing'],
  cycle: SubscriptionCycle,
): number | undefined {
  const { price } = plan;
  if (!planFitsApp(plan) || price.currency !== SUBSCRIPTION_CURRENCY) return undefined;
  if (price.amount_minor === undefined || !billingCycles(billing.cycle).includes(cycle)) {
    return undefined;
  }
  const amountMinor =
    cycle === 'year'
      ? yearlyAmountMinor(price.amount_minor, billing.annualDiscount)
      : price.amount_minor;
  return amountMinor >= 1 ? amountMinor : undefined;
}

export const SUBSCRIBER_STATUSES = ['pending', 'trial', 'active', 'past_due', 'canceled'] as const;

export type SubscriberStatus = (typeof SUBSCRIBER_STATUSES)[number];

export const SUBSCRIBER_MOVES = [
  'pending>active',
  'pending>past_due',
  'pending>canceled',
  'trial>active',
  'trial>past_due',
  'trial>canceled',
  'active>past_due',
  'active>canceled',
  'past_due>active',
  'past_due>canceled',
] as const satisfies readonly `${SubscriberStatus}>${SubscriberStatus}`[];

export const CHARGE_STATUSES = ['pending', 'paid', 'overdue', 'refunded', 'canceled'] as const;

export type ChargeStatus = (typeof CHARGE_STATUSES)[number];

export const CHARGE_MOVES = [
  'pending>paid',
  'pending>overdue',
  'pending>canceled',
  'overdue>paid',
  'overdue>canceled',
  'paid>refunded',
] as const satisfies readonly `${ChargeStatus}>${ChargeStatus}`[];

export const SUBSCRIBER_STATUS_OF_CHARGE = {
  paid: 'active',
  overdue: 'past_due',
} as const satisfies Partial<Record<ChargeStatus, SubscriberStatus>>;

export const appSectionIds = (apps: Apps): string[] =>
  HOSTED_APP_IDS.flatMap((app) => apps[app]?.config.sectionId ?? []);
