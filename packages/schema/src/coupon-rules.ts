import { LIMITS } from './limits.ts';
import { hasExactKeys, isRecord } from './object-shape.ts';

export const COUPON_PERCENTS = [5, 10, 15, 20] as const;

export const COUPON_TRIGGERS = ['delay', 'exit', 'scroll'] as const;

export const COUPON_DELAY_SECONDS = 5;

const CODE_SHAPE = /^[A-Z0-9][A-Z0-9-]*[A-Z0-9]$/u;

export function isCouponCode(value: string): boolean {
  if (value === '') return true;
  return (
    value.length >= LIMITS.couponCodeMin &&
    value.length <= LIMITS.couponCodeMax &&
    CODE_SHAPE.test(value)
  );
}

export interface CouponOffer {
  percent: (typeof COUPON_PERCENTS)[number];
  code: string;
  trigger: (typeof COUPON_TRIGGERS)[number];
}

const COUPON_KEYS = ['percent', 'code', 'trigger'];

export function readCouponOffer(value: unknown): CouponOffer | undefined {
  if (!isRecord(value) || !hasExactKeys(value, COUPON_KEYS)) return undefined;
  const percent: unknown = Reflect.get(value, 'percent');
  const code: unknown = Reflect.get(value, 'code');
  const trigger: unknown = Reflect.get(value, 'trigger');
  const percentOf = COUPON_PERCENTS.find((allowed) => allowed === percent);
  const triggerOf = COUPON_TRIGGERS.find((allowed) => allowed === trigger);
  if (percentOf === undefined || triggerOf === undefined) return undefined;
  if (typeof code !== 'string' || code === '' || !isCouponCode(code)) return undefined;
  return { percent: percentOf, code, trigger: triggerOf };
}

export const normalizeCouponCode = (typed: string): string => typed.trim().toUpperCase();
