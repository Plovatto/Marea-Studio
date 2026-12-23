import { z } from 'zod';
import { LIMITS } from './limits.ts';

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

export const normalizeCouponCode = (typed: string): string => typed.trim().toUpperCase();

export const couponConfig = z.strictObject({
  percent: z.literal(COUPON_PERCENTS),
  code: z.string().refine(isCouponCode, 'is not a coupon code'),
  trigger: z.enum(COUPON_TRIGGERS),
});

export type CouponConfig = z.infer<typeof couponConfig>;
