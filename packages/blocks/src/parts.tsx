import type { Site } from '@marea/schema';
import { deferred, type Deferred } from './deferred.tsx';
import { PART_NAMES, partNamesOf, type PartName } from './part-names.ts';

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

const PARTS = {
  'booking-live': booking,
  'contact-live': contact,
  'newsletter-live': newsletter,
  'testimonial-live': testimonial,
  'subscribe-dialog': subscription,
  'card-deck': deck,
  'card-fan': fan,
  carousel,
  'scratch-card': scratch,
  'prize-wheel': wheel,
  'gravity-tags': tags,
} as const satisfies Record<PartName, Pick<Deferred<never>, 'preload'>>;

const WAIT_MS = 1500;

interface PartsLoading {
  ready: Promise<void>;
  settled: Promise<void>;
}

export function preloadParts(site: Pick<Site, 'apps' | 'sections'>): PartsLoading {
  const settled = Promise.all(partNamesOf(site).map((name) => PARTS[name].preload())).then(
    () => undefined,
  );
  const ready = new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, WAIT_MS);
    void settled.then(() => {
      clearTimeout(timer);
      resolve();
    });
  });
  return { ready, settled };
}

export async function preloadEveryPart() {
  await Promise.all(PART_NAMES.map((name) => PARTS[name].preload()));
}
