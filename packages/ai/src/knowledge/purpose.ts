import type { Goal, Vibe } from '@marea/schema';

export const GOAL_LINES: Readonly<Record<Goal, string>> = {
  sell: 'sell a product or service: show what is offered, the price or "on request", and a buy or order button',
  capture_leads:
    'collect contacts: a short form or WhatsApp, and every section leads to the contact button',
  book: 'get appointments or bookings: a clear "book" button, opening hours and how it works',
  portfolio: 'show work: pictures first, short captions, a button to ask for a quote',
  inform: 'inform about the business or cause: who we are, what we do, where to find us',
  event: 'promote one event: date, place, what happens, and a sign-up or ticket button',
  other: 'a goal that is none of the others: follow the description only',
};

export const VIBE_LINES: Readonly<Record<Vibe, string>> = {
  warm: 'warm and welcoming: sunset colors (orange, rose, dusk violet), round corners, soft shadows, kind wording; background preset dusk',
  trustworthy:
    'trustworthy and serious: deep blue with one teal accent, clear sans font, sober buttons, no loud effects; background preset ocean',
  creative:
    'creative and bold: saturated accent (violet, pink, cyan) on a dark page, big titles, one lively hero effect; background preset aurora',
  premium:
    'premium and quiet: near-black and metal tones, serif titles, thin lines, generous space, almost no decoration; background preset chrome',
  natural:
    'natural and calm: forest greens and earth tones, soft shapes, slow motion; background preset lagoon',
};
