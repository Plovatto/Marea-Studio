import type { Locale } from '@marea/i18n';
import {
  PHONE_COUNTRY_IDS,
  PHONE_DIAL,
  type BookingService,
  type BookingTimeZone,
  type PhoneCountry,
} from '@marea/schema';
import { translate } from './labels.ts';
import { formatMinor } from './money.ts';

export const minutesText = (lang: Locale, minutes: number) =>
  new Intl.NumberFormat(lang, { style: 'unit', unit: 'minute', unitDisplay: 'short' }).format(
    minutes,
  );

export function costText({ price }: Pick<BookingService, 'price'>, lang: Locale) {
  return price.type === 'amount'
    ? formatMinor(price.amount_minor, price.currency, lang)
    : translate(lang, 'pricing.onRequest');
}

export function serviceText(service: BookingService, lang: Locale) {
  return `${service.name} · ${minutesText(lang, service.minutes)} · ${costText(service, lang)}`;
}

export function countryOptions(lang: Locale): { id: PhoneCountry; text: string }[] {
  const names = new Intl.DisplayNames(lang, { type: 'region' });
  const collator = new Intl.Collator(lang);
  return PHONE_COUNTRY_IDS.map((id) => ({
    id,
    text: `${names.of(id) ?? id} (+${PHONE_DIAL[id].dial})`,
  })).sort((left, right) => collator.compare(left.text, right.text));
}

export const dayText = (lang: Locale, day: string) =>
  new Intl.DateTimeFormat(lang, {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date(`${day}T00:00:00Z`));

const clock = { hour: 'numeric', minute: '2-digit' } as const;

export function timeTexts(lang: Locale, timeZone: BookingTimeZone, starts: readonly number[]) {
  const plain = new Intl.DateTimeFormat(lang, { timeZone, ...clock });
  const labels = starts.map((start) => plain.format(start));
  if (new Set(labels).size === labels.length) return labels;
  const named = new Intl.DateTimeFormat(lang, { timeZone, ...clock, timeZoneName: 'short' });
  return starts.map((start) => named.format(start));
}

const QUARTER_MS = 900_000;

const NEIGHBOURS = Array.from({ length: 17 }, (_, index) => index - 8).filter((step) => step !== 0);

export function whenText(lang: Locale, timeZone: BookingTimeZone, start: number) {
  const plain = new Intl.DateTimeFormat(lang, { timeZone, dateStyle: 'full', timeStyle: 'short' });
  const text = plain.format(start);
  const repeats = NEIGHBOURS.some((step) => plain.format(start + step * QUARTER_MS) === text);
  if (!repeats) return text;
  return new Intl.DateTimeFormat(lang, {
    timeZone,
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(start);
}

export function zoneText(lang: Locale, timeZone: BookingTimeZone, instant: number) {
  const named = new Intl.DateTimeFormat(lang, { timeZone, timeZoneName: 'longGeneric' })
    .formatToParts(instant)
    .find((part) => part.type === 'timeZoneName');
  return named?.value ?? timeZone.replaceAll('_', ' ');
}
