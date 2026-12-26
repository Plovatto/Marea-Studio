import type { Apps } from '@marea/schema';
import { deferred, type Deferred } from './deferred.tsx';

const booking = deferred(() => import('./booking-live.tsx').then((module) => module.BookingLive));
const contact = deferred(() => import('./contact-live.tsx').then((module) => module.ContactLive));
const newsletter = deferred(() =>
  import('./newsletter-live.tsx').then((module) => module.NewsletterLive),
);
const testimonial = deferred(() =>
  import('./testimonial-live.tsx').then((module) => module.TestimonialLive),
);
const subscription = deferred(() =>
  import('./subscribe-dialog.tsx').then((module) => module.SubscribeDialog),
);
const notice = deferred(() => import('./cookie-notice.tsx').then((module) => module.CookieNotice));
const popup = deferred(() => import('./coupon-popup.tsx').then((module) => module.CouponPopup));

export const BookingLive = booking.Part;
export const ContactLive = contact.Part;
export const NewsletterLive = newsletter.Part;
export const TestimonialLive = testimonial.Part;
export const SubscribeDialog = subscription.Part;
export const CookieNotice = notice.Part;
export const CouponPopup = popup.Part;

const PARTS_OF_APP = [
  ['booking', booking],
  ['contact_form', contact],
  ['mailing_list', newsletter],
  ['testimonial_requests', testimonial],
  ['plans', subscription],
  ['cookie_notice', notice],
  ['coupon', popup],
] as const satisfies readonly (readonly [keyof Apps, Pick<Deferred<object>, 'preload'>])[];

type EnabledApps = Partial<Record<keyof Apps, Readonly<{ enabled: boolean }> | undefined>>;

export async function preloadParts(apps: EnabledApps) {
  const wanted = PARTS_OF_APP.filter(([app]) => apps[app]?.enabled === true);
  await Promise.all(wanted.map(([, part]) => part.preload()));
}

export async function preloadEveryPart() {
  await Promise.all(PARTS_OF_APP.map(([, part]) => part.preload()));
}
