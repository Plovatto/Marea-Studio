import type { Locale } from './catalog.ts';

export type DurationUnit = 'second' | 'minute' | 'hour' | 'day';

export const formatDuration = (locale: Locale, unit: DurationUnit, amount: number) =>
  new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'long' }).format(amount);
