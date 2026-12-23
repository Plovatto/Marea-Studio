import type { SectionType } from '../tools/types.ts';

interface TradePlan {
  order: readonly SectionType[];
  look: string;
}

const PLANS = {
  services: {
    order: ['hero', 'benefits', 'how_it_works', 'pricing', 'faq', 'cta'],
    look: 'sober color, clear sans font',
  },
  restaurant: {
    order: ['hero', 'carousel', 'benefits', 'faq', 'cta'],
    look: 'warm colors, serif or hand-made titles; the carousel is the menu',
  },
  store: {
    order: ['hero', 'carousel', 'benefits', 'how_it_works', 'faq', 'cta'],
    look: 'strong accent, neutral background; the carousel shows the products',
  },
  portfolio: {
    order: ['hero', 'tilt_cards', 'how_it_works', 'faq', 'cta'],
    look: 'neutral background, one accent, large titles; the cards are the works',
  },
  health: {
    order: ['hero', 'benefits', 'how_it_works', 'faq', 'cta'],
    look: 'light background, calm greens or blues, low energy; never promise a cure',
  },
  classes: {
    order: ['hero', 'benefits', 'how_it_works', 'pricing', 'faq', 'cta'],
    look: 'cheerful accent, round corners',
  },
  event: {
    order: ['hero', 'how_it_works', 'benefits', 'pricing', 'faq', 'cta'],
    look: 'dark or vivid background, high energy; the steps are the schedule',
  },
  nonprofit: {
    order: ['hero', 'benefits', 'how_it_works', 'faq', 'cta'],
    look: 'warm and human, medium energy; the steps show how to help',
  },
  software: {
    order: ['hero', 'benefits', 'how_it_works', 'pricing', 'faq', 'cta'],
    look: 'modern sans font, soft shadows',
  },
} as const satisfies Record<string, TradePlan>;

type NamedTrade = keyof typeof PLANS;

const isNamed = (name: string): name is NamedTrade => Object.hasOwn(PLANS, name);

const NAMED = Object.keys(PLANS).filter(isNamed);

export const TRADES = [...NAMED, 'other'] as const;

export const TRADE_LINES = NAMED.map(
  (trade) => `${trade}: ${PLANS[trade].order.join(' > ')}. ${PLANS[trade].look}.`,
);
