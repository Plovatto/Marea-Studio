import { consumeDailyLimit, dailyCap } from '@marea/db';
import { LIMITS } from '@marea/schema';

const PRODUCT_FORMS = { key: 'forms:product', max: LIMITS.formsPerProductPerDay } as const;

export const productFormsClosed = (d1: D1Database, now: number): Promise<boolean> =>
  dailyCap(d1, { ...PRODUCT_FORMS, now }).reached();

export const spendProductForm = (d1: D1Database, now: number): Promise<boolean> =>
  consumeDailyLimit(d1, { ...PRODUCT_FORMS, now });

export const spendProductFormSource = (
  d1: D1Database,
  source: string,
  now: number,
): Promise<boolean> =>
  consumeDailyLimit(d1, { key: `forms:ip:${source}`, max: LIMITS.formsPerIpPerDay, now });
