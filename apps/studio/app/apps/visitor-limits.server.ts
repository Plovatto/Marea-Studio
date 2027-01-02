import { consumeDailyLimit, dailyCap } from '@marea/db';
import { LIMITS, PRODUCT_FORMS_KEY } from '@marea/schema';
import { spendSourceDay } from './visitor-source.server.ts';

const PRODUCT_FORMS = { key: PRODUCT_FORMS_KEY, max: LIMITS.formsPerProductPerDay } as const;

export const productFormsClosed = (d1: D1Database, now: number): Promise<boolean> =>
  dailyCap(d1, { ...PRODUCT_FORMS, now }).reached();

export const spendProductForm = (d1: D1Database, now: number): Promise<boolean> =>
  consumeDailyLimit(d1, { ...PRODUCT_FORMS, now });

export const spendProductFormSource = (request: Request, d1: D1Database, now: number) =>
  spendSourceDay({
    d1,
    request,
    now,
    scope: 'forms',
    perSource: LIMITS.formsPerIpPerDay,
    perNetwork: LIMITS.formsPerNetworkPerDay,
  }).then((closedBy) => closedBy === undefined);
