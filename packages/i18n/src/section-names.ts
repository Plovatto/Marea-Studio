import type { Site } from '@marea/schema';
import type { templates } from './catalogs/templates.ts';

type SectionType = Site['sections'][number]['type'];

export const SECTION_NAME_KEYS = {
  hero: 'heroName',
  benefits: 'benefitsName',
  how_it_works: 'stepsName',
  pricing: 'plansName',
  faq: 'faqName',
  testimonials: 'testimonialsName',
  map: 'mapName',
  contact: 'contactName',
  newsletter: 'newsletterName',
  booking: 'bookingName',
  cta: 'ctaName',
  tilt_cards: 'tiltName',
  card_stack: 'stackName',
  card_fan: 'fanName',
  carousel: 'carouselName',
  scratch_card: 'scratchName',
  prize_wheel: 'wheelName',
  gravity_tags: 'tagsName',
  before_after: 'compareName',
  countdown: 'countdownName',
} as const satisfies Record<SectionType, keyof (typeof templates)['messages']['pt-BR']>;
