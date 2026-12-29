import { APPS, type BookingSettings } from '@marea/apps-kit';
import { BOOKING_MINUTES, BOOKING_TIME_ZONES, LIMITS, type BookingConfig } from '@marea/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  appDefaults,
  browserZone,
  fits,
  settingsOf,
  TIME_CHOICES,
  timeText,
  withDay,
  withNewService,
  withoutService,
  withService,
  zoneLabel,
} from './booking-form.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

const config: BookingConfig = APPS.booking.defaultConfig('bookingsec1', {
  bookingService: 'Appointment',
});

const settings = settingsOf(config);

const zoneOf = (timeZone: string) =>
  vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
    ...Intl.DateTimeFormat().resolvedOptions(),
    timeZone,
  });

describe('booking form helpers', () => {
  it('lists every quarter of an hour from midnight to the end of the day', () => {
    expect(TIME_CHOICES).toHaveLength(97);
    expect(TIME_CHOICES[0]).toBe(0);
    expect(TIME_CHOICES.at(-1)).toBe(1440);
    expect(TIME_CHOICES.every((minutes) => minutes % LIMITS.bookingCellMinutes === 0)).toBe(true);
  });

  it.each([
    [0, '00:00'],
    [15, '00:15'],
    [540, '09:00'],
    [1425, '23:45'],
    [1440, '24:00'],
  ])('writes %i minutes as %s', (minutes, text) => {
    expect(timeText(minutes)).toBe(text);
  });

  it('keeps only the settings the owner can change', () => {
    expect(new Set(Object.keys(settings))).toEqual(
      new Set(['closes', 'confirm', 'days', 'opens', 'services', 'step', 'timeZone']),
    );
  });

  it('mirrors the contract: valid settings fit, invalid ones do not', () => {
    expect(fits(config, settings)).toBe(true);
    expect(fits(config, { ...settings, days: [] })).toBe(false);
    expect(fits(config, { ...settings, days: [3, 1] })).toBe(false);
    expect(fits(config, { ...settings, opens: 600, closes: 600 })).toBe(false);
    expect(fits(config, { ...settings, opens: 10 })).toBe(false);
    expect(fits(config, { ...settings, opens: 1020, closes: 1080 })).toBe(true);
    expect(fits(config, { ...settings, services: [] })).toBe(false);
  });

  it('turns a day on in ascending order and off again', () => {
    const withSaturday = withDay(settings, 6);
    const withSunday = withDay(withSaturday, 0);

    expect(withSaturday.days).toEqual([1, 2, 3, 4, 5, 6]);
    expect(withSunday.days).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(withDay(withSunday, 3).days).toEqual([0, 1, 2, 4, 5, 6]);
    expect(fits(config, withSunday)).toBe(true);
  });

  it('adds a service with a new id, on request, no longer than the opening hours', () => {
    const added = withNewService(settings, 'New');
    const created = added.services.at(-1);

    expect(added.services).toHaveLength(2);
    expect(created).toMatchObject({ name: 'New', minutes: 60, price: { type: 'on_request' } });
    expect(created?.id).not.toBe(settings.services[0]?.id);
    expect(fits(config, added)).toBe(true);
  });

  it.each([
    [15, 15],
    [30, 30],
    [45, 45],
    [60, 60],
    [600, 60],
  ])('gives a new service the longest duration that fits a span of %i minutes', (span, minutes) => {
    const tight: BookingSettings = { ...settings, opens: 600, closes: 600 + span };

    expect(withNewService(tight, 'New').services.at(-1)?.minutes).toBe(minutes);
  });

  it('only offers durations from the closed list to a new service', () => {
    expect(BOOKING_MINUTES).toContain(withNewService(settings, 'New').services.at(-1)?.minutes);
  });

  it('renames and removes a service by id and leaves the others alone', () => {
    const two = withNewService(settings, 'Second');
    const [first, second] = two.services;
    const renamed = withService(two, first?.id ?? '', { name: 'First' });

    expect(renamed.services.map((service) => service.name)).toEqual(['First', 'Second']);
    expect(withService(two, 'missing', { name: 'X' }).services).toEqual(two.services);
    expect(withoutService(two, first?.id ?? '').services).toEqual([second]);
  });

  it('writes a zone the way a person reads it', () => {
    expect(zoneLabel('America/Sao_Paulo')).toBe('America/Sao Paulo');
    expect(zoneLabel('UTC')).toBe('UTC');
  });

  it('knows 85 time zones and reads the one of the browser only when it is in the list', () => {
    expect(BOOKING_TIME_ZONES).toHaveLength(85);
    zoneOf('Europe/Lisbon');

    expect(browserZone()).toBe('Europe/Lisbon');

    zoneOf('Asia/Singapore');

    expect(browserZone()).toBe('Asia/Singapore');

    zoneOf('Etc/Unknown');

    expect(browserZone()).toBeUndefined();
  });

  it('maps the old names a browser may report to the zone of the list', () => {
    zoneOf('Asia/Calcutta');

    expect(browserZone()).toBe('Asia/Kolkata');

    zoneOf('US/Pacific');

    expect(browserZone()).toBe('America/Los_Angeles');
  });

  it('only maps old names to zones that are in the list', () => {
    for (const zone of ['Etc/UTC', 'Asia/Katmandu', 'Asia/Dacca', 'US/Hawaii', 'Brazil/East']) {
      zoneOf(zone);

      expect(BOOKING_TIME_ZONES).toContain(browserZone());
    }
  });

  it('names the starting service in the site language and uses the browser zone', () => {
    zoneOf('Asia/Tokyo');

    expect(appDefaults('pt-BR')).toEqual({
      bookingService: 'Atendimento',
      bookingTimeZone: 'Asia/Tokyo',
    });
    expect(appDefaults('en').bookingService).toBe('Appointment');
    expect(appDefaults('ja').bookingService).toBe('ご予約');
  });

  it('leaves the zone out when the browser zone is not in the list', () => {
    zoneOf('Etc/Unknown');

    expect(appDefaults('en').bookingTimeZone).toBeUndefined();
  });
});
