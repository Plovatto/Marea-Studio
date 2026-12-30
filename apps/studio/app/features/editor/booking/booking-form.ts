import type { AppDefaults, BookingSettings } from '@marea/apps-kit';
import { booking as bookingCatalog, createTranslator } from '@marea/i18n';
import {
  BOOKING_MINUTES,
  BOOKING_TIME_ZONES,
  bookingConfigSchema,
  LIMITS,
  type BookingConfig,
  type BookingService,
  type BookingTimeZone,
  type Language,
} from '@marea/schema';
import { newSectionId } from '../../../lib/sections.ts';

const HOUR = 60;

const DAY = 24 * HOUR;

export const TIME_CHOICES = Array.from(
  { length: DAY / LIMITS.bookingCellMinutes + 1 },
  (_, index) => index * LIMITS.bookingCellMinutes,
);

export const timeText = (minutes: number) =>
  `${String(Math.floor(minutes / HOUR)).padStart(2, '0')}:${String(minutes % HOUR).padStart(2, '0')}`;

export const settingsOf = ({
  services,
  days,
  opens,
  closes,
  step,
  timeZone,
  confirm,
}: BookingConfig): BookingSettings => ({ services, days, opens, closes, step, timeZone, confirm });

export const fits = (config: BookingConfig, settings: BookingSettings) =>
  bookingConfigSchema.safeParse({ ...settings, sectionId: config.sectionId }).success;

export const withService = (
  settings: BookingSettings,
  serviceId: string,
  patch: Partial<Omit<BookingService, 'id'>>,
): BookingSettings => ({
  ...settings,
  services: settings.services.map((service) =>
    service.id === serviceId ? { ...service, ...patch } : service,
  ),
});

export const withoutService = (settings: BookingSettings, serviceId: string): BookingSettings => ({
  ...settings,
  services: settings.services.filter((service) => service.id !== serviceId),
});

export function withNewService(settings: BookingSettings, name: string): BookingSettings {
  const span = settings.closes - settings.opens;
  const minutes =
    BOOKING_MINUTES.filter((choice) => choice <= Math.min(HOUR, span)).at(-1) ?? BOOKING_MINUTES[0];
  return {
    ...settings,
    services: [
      ...settings.services,
      { id: newSectionId(), name, minutes, price: { type: 'on_request' } },
    ],
  };
}

export const withDay = (settings: BookingSettings, day: number): BookingSettings => ({
  ...settings,
  days: settings.days.includes(day)
    ? settings.days.filter((open) => open !== day)
    : [...settings.days, day].sort((first, second) => first - second),
});

export const zoneLabel = (zone: BookingTimeZone) => zone.replaceAll('_', ' ');

const isZone = (zone: string): zone is BookingTimeZone =>
  BOOKING_TIME_ZONES.some((known) => known === zone);

const ZONE_ALIASES: Readonly<Record<string, BookingTimeZone>> = {
  'Etc/UTC': 'UTC',
  'Etc/GMT': 'UTC',
  GMT: 'UTC',
  'Asia/Calcutta': 'Asia/Kolkata',
  'Asia/Katmandu': 'Asia/Kathmandu',
  'Asia/Dacca': 'Asia/Dhaka',
  'Asia/Istanbul': 'Europe/Istanbul',
  'America/Buenos_Aires': 'America/Argentina/Buenos_Aires',
  'US/Eastern': 'America/New_York',
  'US/Central': 'America/Chicago',
  'US/Mountain': 'America/Denver',
  'US/Pacific': 'America/Los_Angeles',
  'US/Hawaii': 'Pacific/Honolulu',
  'Brazil/East': 'America/Sao_Paulo',
};

export function browserZone(): BookingTimeZone | undefined {
  const zone = new Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (isZone(zone)) return zone;
  return ZONE_ALIASES[zone];
}

export const appDefaults = (language: Language): AppDefaults => ({
  bookingService: createTranslator(bookingCatalog)(language, 'defaultService'),
  bookingTimeZone: browserZone(),
});
