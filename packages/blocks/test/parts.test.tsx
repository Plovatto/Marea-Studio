import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocked = (name: string) => () => <i>{name}</i>;

async function freshParts() {
  vi.resetModules();
  vi.doMock('../src/card-deck.tsx', () => ({ CardDeck: mocked('deck') }));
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
  vi.doMock('../src/cookie-notice.tsx', () => ({ CookieNotice: mocked('notice') }));
  vi.doMock('../src/coupon-popup.tsx', () => ({ CouponPopup: mocked('popup') }));
  return import('../src/parts.tsx');
}

const NO_PROPS = {} as never;

const markup = (Part: (props: never) => ReactElement) => renderToStaticMarkup(Part(NO_PROPS));

describe('parts loaded on demand', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('loads only the parts of the apps that are on', async () => {
    const parts = await freshParts();

    await parts.preloadParts({
      apps: { contact_form: { enabled: true }, booking: { enabled: false } },
      sections: [{ type: 'hero' }],
    });

    expect(markup(parts.ContactLive)).toBe('<i>contact</i>');
    expect(markup(parts.BookingLive)).toBe('');
    expect(markup(parts.NewsletterLive)).toBe('');
  });

  it.each([
    ['booking', 'BookingLive', 'booking'],
    ['contact_form', 'ContactLive', 'contact'],
    ['mailing_list', 'NewsletterLive', 'newsletter'],
    ['testimonial_requests', 'TestimonialLive', 'testimonial'],
    ['plans', 'SubscribeDialog', 'dialog'],
    ['cookie_notice', 'CookieNotice', 'notice'],
    ['coupon', 'CouponPopup', 'popup'],
  ] as const)('loads the part of %s', async (app, part, text) => {
    const parts = await freshParts();

    await parts.preloadParts({ apps: { [app]: { enabled: true } }, sections: [] });

    expect(markup(parts[part])).toBe(`<i>${text}</i>`);
  });

  it.each([
    ['card_stack', 'CardDeck', 'deck'],
    ['card_fan', 'CardFan', 'fan'],
    ['carousel', 'Carousel', 'carousel'],
    ['scratch_card', 'ScratchCard', 'scratch'],
    ['prize_wheel', 'PrizeWheel', 'wheel'],
    ['gravity_tags', 'GravityTags', 'tags'],
  ] as const)('loads the part of a %s section and no other', async (type, part, text) => {
    const parts = await freshParts();

    await parts.preloadParts({ apps: {}, sections: [{ type: 'hero' }, { type }] });

    expect(markup(parts[part])).toBe(`<i>${text}</i>`);
    expect(markup(parts.CardFan)).toBe(type === 'card_fan' ? '<i>fan</i>' : '');
  });

  it('loads nothing for a site without apps', async () => {
    const parts = await freshParts();

    await parts.preloadParts({ apps: {}, sections: [{ type: 'hero' }, { type: 'faq' }] });

    expect(markup(parts.ContactLive)).toBe('');
  });

  it('loads every part when asked, for the editor and the tests', async () => {
    const parts = await freshParts();

    await parts.preloadEveryPart();

    expect(markup(parts.CouponPopup)).toBe('<i>popup</i>');
    expect(markup(parts.PrizeWheel)).toBe('<i>wheel</i>');
    expect(markup(parts.TestimonialLive)).toBe('<i>testimonial</i>');
  });
});
