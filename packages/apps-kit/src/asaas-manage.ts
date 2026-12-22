import type { SubscriptionCycle } from '@marea/schema';
import { z } from 'zod';
import {
  AsaasCallError,
  asaasCall,
  type AsaasAccount,
  type AsaasCallFailure,
} from './asaas-call.ts';

const ASAAS_CYCLES = { month: 'MONTHLY', year: 'YEARLY' } as const satisfies Record<
  SubscriptionCycle,
  string
>;

const subscriptionIdSchema = z.string().regex(/^sub_[A-Za-z0-9]{1,64}$/);
const paymentIdSchema = z.string().regex(/^\w{1,100}$/);

const idReply = z.object({ id: z.string().min(1).max(100) });
const deleteReply = z.object({ deleted: z.boolean() });

export type AsaasManageResult = { ok: true } | { ok: false; reason: AsaasCallFailure };

async function attempt(run: () => Promise<unknown>): Promise<AsaasManageResult> {
  try {
    await run();
    return { ok: true };
  } catch (error) {
    if (error instanceof AsaasCallError) return { ok: false, reason: error.reason };
    throw error;
  }
}

interface SubscriptionPatch {
  nextDueDate?: string;
  amountMinor?: number;
  cycle?: SubscriptionCycle;
}

export function updateAsaasSubscription(
  account: AsaasAccount,
  subscriptionId: string,
  patch: SubscriptionPatch,
) {
  const body: Record<string, unknown> = { updatePendingPayments: true };
  if (patch.nextDueDate) body.nextDueDate = patch.nextDueDate;
  if (patch.amountMinor !== undefined) body.value = patch.amountMinor / 100;
  if (patch.cycle) body.cycle = ASAAS_CYCLES[patch.cycle];
  return attempt(() =>
    asaasCall(
      account,
      'PUT',
      `/v3/subscriptions/${subscriptionIdSchema.parse(subscriptionId)}`,
      body,
      idReply,
    ),
  );
}

export function removeAsaasSubscription(account: AsaasAccount, subscriptionId: string) {
  return attempt(() =>
    asaasCall(
      account,
      'DELETE',
      `/v3/subscriptions/${subscriptionIdSchema.parse(subscriptionId)}`,
      undefined,
      deleteReply,
    ),
  );
}

export function refundAsaasPayment(account: AsaasAccount, paymentId: string) {
  return attempt(() =>
    asaasCall(
      account,
      'POST',
      `/v3/payments/${paymentIdSchema.parse(paymentId)}/refund`,
      {},
      idReply,
    ),
  );
}

export function reissueAsaasPayment(
  account: AsaasAccount,
  paymentId: string,
  charge: { amountMinor: number; dueDate: string },
) {
  return attempt(() =>
    asaasCall(
      account,
      'PUT',
      `/v3/payments/${paymentIdSchema.parse(paymentId)}`,
      { billingType: 'UNDEFINED', value: charge.amountMinor / 100, dueDate: charge.dueDate },
      idReply,
    ),
  );
}
