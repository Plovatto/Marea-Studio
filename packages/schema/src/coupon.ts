import { z } from 'zod';
import { COUPON_PERCENTS, COUPON_TRIGGERS, isCouponCode } from './coupon-rules.ts';

export const couponConfig = z.strictObject({
  percent: z.literal(COUPON_PERCENTS),
  code: z.string().refine(isCouponCode, 'is not a coupon code'),
  trigger: z.enum(COUPON_TRIGGERS),
});

export type CouponConfig = z.infer<typeof couponConfig>;
