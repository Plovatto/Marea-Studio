import { LIMITS } from './limits.ts';

export const BOOKING_MINUTE_MS = 60_000;

const DAY_MS = 86_400_000;

export const BOOKING_DAY_MINUTES = 1440;

const DAY_KEY_LENGTH = 10;

const SEARCH_SPAN_MS = 15 * 3_600_000;

const SECOND_MS = 1000;

const BOOKING_CELL_MS = LIMITS.bookingCellMinutes * BOOKING_MINUTE_MS;

const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/u;

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterOf(timeZone: string): Intl.DateTimeFormat {
  const cached = formatters.get(timeZone);
  if (cached) return cached;
  const made = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  });
  formatters.set(timeZone, made);
  return made;
}

interface Parts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function partsAt(timeZone: string, instant: number): Parts {
  const found: Partial<Record<Intl.DateTimeFormatPartTypes, number>> = {};
  for (const part of formatterOf(timeZone).formatToParts(instant)) {
    if (part.type !== 'literal') found[part.type] = Number(part.value);
  }
  return {
    year: found.year ?? 0,
    month: found.month ?? 0,
    day: found.day ?? 0,
    hour: found.hour ?? 0,
    minute: found.minute ?? 0,
    second: found.second ?? 0,
  };
}

function offsetMinutes(timeZone: string, instant: number): number {
  const at = partsAt(timeZone, instant);
  const local = Date.UTC(at.year, at.month - 1, at.day, at.hour, at.minute, at.second);
  return Math.round((local - Math.floor(instant / SECOND_MS) * SECOND_MS) / BOOKING_MINUTE_MS);
}

const pad = (value: number, size: number) => String(value).padStart(size, '0');

const KEY_YEAR = 4;

const KEY_PART = 2;

function dayKey(year: number, month: number, day: number): string {
  return `${pad(year, KEY_YEAR)}-${pad(month, KEY_PART)}-${pad(day, KEY_PART)}`;
}

export function localDay(timeZone: string, instant: number): string {
  const at = partsAt(timeZone, instant);
  return dayKey(at.year, at.month, at.day);
}

export function dayNumber(day: string): number | undefined {
  const match = DAY_PATTERN.exec(day);
  if (!match) return undefined;
  const [, year, month, date] = match.map(Number);
  if (year === undefined || month === undefined || date === undefined) return undefined;
  const stamp = Date.UTC(year, month - 1, date);
  return new Date(stamp).toISOString().slice(0, DAY_KEY_LENGTH) === day
    ? stamp / DAY_MS
    : undefined;
}

export const dayOfNumber = (number: number): string =>
  new Date(number * DAY_MS).toISOString().slice(0, DAY_KEY_LENGTH);

export const weekdayOf = (day: number): number => new Date(day * DAY_MS).getUTCDay();

function localReadings(timeZone: string, day: number, minuteOfDay: number) {
  const guess = day * DAY_MS + minuteOfDay * BOOKING_MINUTE_MS;
  const before = offsetMinutes(timeZone, guess - DAY_MS);
  const after = offsetMinutes(timeZone, guess + DAY_MS);
  const valid = [...new Set([before, after])]
    .map((offset) => guess - offset * BOOKING_MINUTE_MS)
    .filter((instant) => offsetMinutes(timeZone, instant) * BOOKING_MINUTE_MS === guess - instant);
  return { guess, before, valid };
}

const wallAt = (timeZone: string, instant: number): number =>
  instant + offsetMinutes(timeZone, instant) * BOOKING_MINUTE_MS;

function firstInstantReading(timeZone: string, wall: number): number {
  let low = wall - SEARCH_SPAN_MS;
  let high = wall + SEARCH_SPAN_MS;
  while (high - low > BOOKING_MINUTE_MS) {
    const middle = low + Math.floor((high - low) / BOOKING_MINUTE_MS / 2) * BOOKING_MINUTE_MS;
    if (wallAt(timeZone, middle) >= wall) high = middle;
    else low = middle;
  }
  return high;
}

export function instantOfLocal(timeZone: string, day: number, minuteOfDay: number): number {
  const { guess, before, valid } = localReadings(timeZone, day, minuteOfDay);
  if (valid.length === 0) return guess - before * BOOKING_MINUTE_MS;
  return Math.min(...valid);
}

export function closingInstantOfLocal(timeZone: string, day: number, minuteOfDay: number): number {
  const { guess, valid } = localReadings(timeZone, day, minuteOfDay);
  if (valid.length === 0) return firstInstantReading(timeZone, guess);
  return Math.min(...valid);
}

export const isOnCell = (instant: number): boolean =>
  Number.isInteger(instant) && instant % BOOKING_CELL_MS === 0;

export function bookingCells(start: number, minutes: number): number[] {
  const count = minutes / LIMITS.bookingCellMinutes;
  return Array.from({ length: count }, (_, index) => start + index * BOOKING_CELL_MS);
}
