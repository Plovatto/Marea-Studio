import { utcDay } from '@marea/schema';

export { utcDay };

export const startOfUtcDay = (now: number) => Date.parse(utcDay(now));
