import { asaasPaymentIdSchema, DAY_MS, SUBSCRIPTION_CYCLES, utcDay } from '@marea/schema';
import { z } from 'zod';

const MAX_EXTRA_DAYS = 60;
export const REISSUE_DAYS = 3;

const subscriberId = z.uuid();

export const panelActionSchema = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('extra_days'),
    subscriberId,
    days: z.int().min(1).max(MAX_EXTRA_DAYS),
    from: z.iso.date(),
  }),
  z.strictObject({ action: z.literal('free_month'), subscriberId, from: z.iso.date() }),
  z.strictObject({
    action: z.literal('change_plan'),
    subscriberId,
    planId: z.string().regex(/^[a-z0-9]{10,24}$/),
    cycle: z.enum(SUBSCRIPTION_CYCLES),
  }),
  z.strictObject({ action: z.literal('charge_again'), paymentId: asaasPaymentIdSchema }),
  z.strictObject({ action: z.literal('cancel'), subscriberId, confirm: z.literal(true) }),
  z.strictObject({
    action: z.literal('refund'),
    paymentId: asaasPaymentIdSchema,
    confirm: z.literal(true),
  }),
]);

export type PanelAction = z.infer<typeof panelActionSchema>;

export const mayManagePlans = (role: string): boolean => role === 'owner' || role === 'financeiro';

const dateParts = (date: string) => {
  const [year = 0, month = 1, day = 1] = date.split('-').map(Number);
  return { year, month, day };
};

export function addDays(date: string, days: number): string {
  const { year, month, day } = dateParts(date);
  return utcDay(Date.UTC(year, month - 1, day) + days * DAY_MS);
}

export function addMonths(date: string, months: number): string {
  const { year, month, day } = dateParts(date);
  const first = Date.UTC(year, month - 1 + months, 1);
  const lastDay = new Date(
    Date.UTC(new Date(first).getUTCFullYear(), new Date(first).getUTCMonth() + 1, 0),
  ).getUTCDate();
  return utcDay(first + (Math.min(day, lastDay) - 1) * DAY_MS);
}
