import { bookingConfigSchema, siteSchema } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import {
  APPS,
  disableApp,
  enableApp,
  releaseAppSection,
  setBookingConfig,
  type BookingSettings,
} from '../src/index.ts';
import { base, booking, faq } from './fixtures.ts';

const agenda = booking;

const withHost = base;

const withoutHost = siteSchema.parse({
  ...base,
  sections: base.sections.filter((section) => section.type !== 'booking'),
});

const settings = (patch: Partial<BookingSettings> = {}): BookingSettings => {
  const { services, days, opens, closes, step, timeZone, confirm } = APPS.booking.defaultConfig(
    agenda.id,
  );
  return { services, days, opens, closes, step, timeZone, confirm, ...patch };
};

describe('enableApp for the booking app', () => {
  it('links the booking section the page already has, with a valid starting agenda', () => {
    const on = enableApp(withHost, 'booking', agenda);

    expect(on.sections).toBe(withHost.sections);
    expect(on.apps.booking).toEqual({
      enabled: true,
      config: APPS.booking.defaultConfig(agenda.id),
    });
    expect(bookingConfigSchema.safeParse(on.apps.booking?.config).success).toBe(true);
  });

  it('starts by asking for approval, on weekdays, with one service on request', () => {
    const { confirm, days, services } = APPS.booking.defaultConfig(agenda.id);

    expect(confirm).toBe('approval');
    expect(days).toEqual([1, 2, 3, 4, 5]);
    expect(services).toHaveLength(1);
    expect(services[0]?.price).toEqual({ type: 'on_request' });
  });

  it('adds the section it was given when the page has none', () => {
    const on = enableApp(withoutHost, 'booking', agenda);

    expect(on.sections.at(-1)?.id).toBe(agenda.id);
    expect(on.apps.booking?.config.sectionId).toBe(agenda.id);
  });

  it('refuses a section of another type', () => {
    expect(enableApp(withoutHost, 'booking', faq)).toBe(withoutHost);
  });

  it('turns the app off and on again without changing its section, and releases it with the section', () => {
    const on = enableApp(withHost, 'booking', agenda);
    const off = disableApp(on, 'booking');

    expect(off.apps.booking?.enabled).toBe(false);
    expect(enableApp(off, 'booking', agenda).apps.booking?.enabled).toBe(true);
    expect(releaseAppSection(on, agenda.id).apps.booking).toBeUndefined();
  });
});

describe('setBookingConfig', () => {
  const on = enableApp(withHost, 'booking', agenda);

  it('changes the settings and keeps the section link', () => {
    const next = setBookingConfig(on, settings({ confirm: 'auto', closes: 1020 }));

    expect(next.apps.booking?.config).toMatchObject({
      sectionId: agenda.id,
      confirm: 'auto',
      closes: 1020,
    });
  });

  it('keeps the site as it was when the settings are not valid', () => {
    expect(setBookingConfig(on, settings({ days: [] }))).toBe(on);
    expect(setBookingConfig(on, settings({ opens: 600, closes: 600 }))).toBe(on);
  });

  it('keeps the site as it was when nothing changes or the app is off', () => {
    expect(setBookingConfig(on, settings())).toBe(on);
    const off = disableApp(on, 'booking');
    expect(setBookingConfig(off, settings({ confirm: 'auto' }))).toBe(off);
    expect(setBookingConfig(withHost, settings({ confirm: 'auto' }))).toBe(withHost);
  });
});
