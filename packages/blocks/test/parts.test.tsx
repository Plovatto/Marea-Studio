import type { Site } from '@marea/schema';
import { createElement, type ComponentType, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cardFan, cardStack, hero } from './fixtures.ts';

const mocked = (name: string) => () => <i>{name}</i>;

const withSections = (...sections: Site['sections']): Pick<Site, 'apps' | 'sections'> => ({
  apps: {},
  sections: [hero, ...sections],
});

async function freshParts(
  deck: () => object | Promise<object> = () => ({ CardDeck: mocked('deck') }),
  hosted = false,
) {
  vi.resetModules();
  if (hosted) {
    vi.doMock('@marea/schema/values', async (original) => ({
      ...(await original<object>()),
      hostsLiveForm: (
        site: { apps: Record<string, { enabled: boolean } | undefined> },
        app: string,
      ) => site.apps[app]?.enabled === true,
    }));
  }
  vi.doMock('../src/card-deck.tsx', deck);
  vi.doMock('../src/card-fan.tsx', () => ({ CardFan: mocked('fan') }));
  vi.doMock('../src/carousel.tsx', () => ({ Carousel: mocked('carousel') }));
  vi.doMock('../src/scratch-card.tsx', () => ({ ScratchCard: mocked('scratch') }));
  vi.doMock('../src/prize-wheel.tsx', () => ({ PrizeWheel: mocked('wheel') }));
  vi.doMock('../src/gravity-tags.tsx', () => ({ GravityTags: mocked('tags') }));
  vi.doMock('../src/booking-live.tsx', () => ({ BookingLive: mocked('booking') }));
  vi.doMock('../src/contact-live.tsx', () => ({ ContactLive: mocked('contact') }));
  vi.doMock('../src/newsletter-live.tsx', () => ({ NewsletterLive: mocked('newsletter') }));
  vi.doMock('../src/testimonial-live.tsx', () => ({ TestimonialLive: mocked('testimonial') }));
  vi.doMock('../src/subscribe-dialog.tsx', () => ({ SubscribeDialog: mocked('dialog') }));
  return import('../src/parts.tsx');
}

const markup = (Part: (props: never) => ReactElement) =>
  renderToStaticMarkup(createElement(Part as ComponentType));

describe('parts loaded on demand', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useRealTimers();
  });

  it('loads the parts of the sections the page has and no other', async () => {
    const parts = await freshParts();

    await parts.preloadParts(withSections(cardStack)).settled;

    expect(markup(parts.CardDeck)).toBe('<i>deck</i>');
    expect(markup(parts.CardFan)).toBe('');
    expect(markup(parts.PrizeWheel)).toBe('');
  });

  it('does not load the part of a hidden section', async () => {
    const parts = await freshParts();

    await parts.preloadParts(withSections({ ...cardStack, hidden: true }, cardFan)).settled;

    expect(markup(parts.CardDeck)).toBe('');
    expect(markup(parts.CardFan)).toBe('<i>fan</i>');
  });

  it.each([
    ['booking', 'BookingLive', 'booking'],
    ['contact_form', 'ContactLive', 'contact'],
    ['mailing_list', 'NewsletterLive', 'newsletter'],
    ['testimonial_requests', 'TestimonialLive', 'testimonial'],
    ['plans', 'SubscribeDialog', 'dialog'],
  ] as const)('loads the part of the %s app, and only that one', async (app, part, text) => {
    const parts = await freshParts(undefined, true);

    await parts.preloadParts({ apps: { [app]: { enabled: true } }, sections: [hero] }).settled;

    expect(markup(parts[part])).toBe(`<i>${text}</i>`);
    expect(markup(parts.CardDeck)).toBe('');
  });

  it('loads nothing for an app that is off', async () => {
    const parts = await freshParts(undefined, true);

    await parts.preloadParts({ apps: { booking: { enabled: false } } as never, sections: [hero] })
      .settled;

    expect(markup(parts.BookingLive)).toBe('');
  });

  it('loads nothing for a page without parts', async () => {
    const parts = await freshParts();

    await parts.preloadParts(withSections()).settled;

    expect(markup(parts.CardDeck)).toBe('');
  });

  it('loads every part when asked, for the editor and the tests', async () => {
    const parts = await freshParts();

    await parts.preloadEveryPart();

    expect(markup(parts.PrizeWheel)).toBe('<i>wheel</i>');
    expect(markup(parts.SubscribeDialog)).toBe('<i>dialog</i>');
    expect(markup(parts.TestimonialLive)).toBe('<i>testimonial</i>');
  });

  it('stops waiting for a slow part so the page is not held back', async () => {
    vi.useFakeTimers();
    const parts = await freshParts(() => new Promise<object>(() => undefined));
    let done = false;

    const waiting = parts.preloadParts(withSections(cardStack)).ready.then(() => {
      done = true;
    });
    await vi.advanceTimersByTimeAsync(1400);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(200);
    await waiting;

    expect(done).toBe(true);
  });
});
