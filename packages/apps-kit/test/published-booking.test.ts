import { describe, expect, it } from 'vitest';
import { APPS, enableApp, publishedBookingConfig, setBookingConfig } from '../src/index.ts';
import { base, booking } from './fixtures.ts';

const withApp = enableApp(base, 'booking', booking, { bookingService: 'Consulta' });

const saved = (): unknown => {
  const { services, days, opens, closes, step, timeZone, confirm } = APPS.booking.defaultConfig(
    booking.id,
    { bookingService: 'Consulta' },
  );
  return setBookingConfig(withApp, { services, days, opens, closes, step, timeZone, confirm });
};

const patched = (patch: (page: Record<string, unknown>) => void): unknown => {
  const page = structuredClone(saved()) as Record<string, unknown>;
  patch(page);
  return page;
};

describe('booking agenda of the published site', () => {
  it('reads the configuration saved by the owner', () => {
    expect(publishedBookingConfig(saved())).toMatchObject({
      sectionId: booking.id,
      ownerSaved: true,
    });
  });

  it('refuses an agenda the owner never saved', () => {
    expect(publishedBookingConfig(withApp)).toBeUndefined();
  });

  it.each([
    [
      'the app being off',
      (page: Record<string, unknown>) => {
        (page.apps as { booking: { enabled: boolean } }).booking.enabled = false;
      },
    ],
    [
      'no app',
      (page: Record<string, unknown>) => {
        page.apps = {};
      },
    ],
    [
      'a hidden section',
      (page: Record<string, unknown>) => {
        for (const section of page.sections as { id: string; hidden: boolean }[]) {
          if (section.id === booking.id) section.hidden = true;
        }
      },
    ],
    [
      'a section whose items are hidden',
      (page: Record<string, unknown>) => {
        for (const section of page.sections as { id: string; hide: Record<string, boolean> }[]) {
          if (section.id === booking.id) section.hide.itens = true;
        }
      },
    ],
    [
      'a configuration of another shape',
      (page: Record<string, unknown>) => {
        (page.apps as { booking: { config: { step: number } } }).booking.config.step = 7;
      },
    ],
  ])('refuses %s', (_label, patch) => {
    expect(publishedBookingConfig(patched(patch))).toBeUndefined();
  });

  it.each([undefined, null, [], 'text', { apps: 1 }])('refuses %j', (value) => {
    expect(publishedBookingConfig(value)).toBeUndefined();
  });
});
