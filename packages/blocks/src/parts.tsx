import type { Apps, Site } from '@marea/schema';
import { deferred, type Deferred } from './deferred.tsx';

const deck = deferred(() => import('./card-deck.tsx').then((module) => module.CardDeck));
const fan = deferred(() => import('./card-fan.tsx').then((module) => module.CardFan));
const carousel = deferred(() => import('./carousel.tsx').then((module) => module.Carousel));
const scratch = deferred(() => import('./scratch-card.tsx').then((module) => module.ScratchCard));
const wheel = deferred(() => import('./prize-wheel.tsx').then((module) => module.PrizeWheel));
const tags = deferred(() => import('./gravity-tags.tsx').then((module) => module.GravityTags));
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

export const CardDeck = deck.Part;
export const CardFan = fan.Part;
export const Carousel = carousel.Part;
export const ScratchCard = scratch.Part;
export const PrizeWheel = wheel.Part;
export const GravityTags = tags.Part;
export const BookingLive = booking.Part;
export const ContactLive = contact.Part;
export const NewsletterLive = newsletter.Part;
export const TestimonialLive = testimonial.Part;
export const SubscribeDialog = subscription.Part;
export const CookieNotice = notice.Part;
export const CouponPopup = popup.Part;

type Preloadable = Pick<Deferred<object>, 'preload'>;

const PARTS_OF_APP = [
  ['booking', booking],
  ['contact_form', contact],
  ['mailing_list', newsletter],
  ['testimonial_requests', testimonial],
  ['plans', subscription],
  ['cookie_notice', notice],
  ['coupon', popup],
] as const satisfies readonly (readonly [keyof Apps, Preloadable])[];

const PARTS_OF_SECTION = [
  ['card_stack', deck],
  ['card_fan', fan],
  ['carousel', carousel],
  ['scratch_card', scratch],
  ['prize_wheel', wheel],
  ['gravity_tags', tags],
] as const satisfies readonly (readonly [Site['sections'][number]['type'], Preloadable])[];

type EnabledApps = Partial<Record<keyof Apps, Readonly<{ enabled: boolean }> | undefined>>;

interface PageParts {
  apps: EnabledApps;
  sections: readonly Readonly<{ type: string }>[];
}

export async function preloadParts({ apps, sections }: Readonly<PageParts>) {
  const types = new Set(sections.map((section) => section.type));
  await Promise.all([
    ...PARTS_OF_APP.filter(([app]) => apps[app]?.enabled === true).map(([, part]) =>
      part.preload(),
    ),
    ...PARTS_OF_SECTION.filter(([type]) => types.has(type)).map(([, part]) => part.preload()),
  ]);
}

export async function preloadEveryPart() {
  await Promise.all([...PARTS_OF_APP, ...PARTS_OF_SECTION].map(([, part]) => part.preload()));
}
