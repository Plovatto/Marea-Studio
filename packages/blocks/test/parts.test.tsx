import type { ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocked = (name: string) => () => <i>{name}</i>;

async function freshParts() {
  vi.resetModules();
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

const markup = (Part: ComponentType<never>) => renderToStaticMarkup(<Part {...NO_PROPS} />);

describe('parts loaded on demand', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('loads only the parts of the apps that are on', async () => {
    const parts = await freshParts();

    await parts.preloadParts({ contact_form: { enabled: true }, booking: { enabled: false } });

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

    await parts.preloadParts({ [app]: { enabled: true } });

    expect(markup(parts[part])).toBe(`<i>${text}</i>`);
  });

  it('loads nothing for a site without apps', async () => {
    const parts = await freshParts();

    await parts.preloadParts({});

    expect(markup(parts.ContactLive)).toBe('');
  });

  it('loads every part when asked, for the editor and the tests', async () => {
    const parts = await freshParts();

    await parts.preloadEveryPart();

    expect(markup(parts.CouponPopup)).toBe('<i>popup</i>');
    expect(markup(parts.TestimonialLive)).toBe('<i>testimonial</i>');
  });
});
