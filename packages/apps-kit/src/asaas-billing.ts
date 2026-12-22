import { createHttpClient } from '@marea/http';
import type { SubscriptionCycle } from '@marea/schema';
import { z } from 'zod';
import { ASAAS_HOSTS, asaasClientHeaders } from './asaas.ts';
import { AsaasCallError, asaasCall, CALL_TIMEOUT_MS, type AsaasAccount } from './asaas-call.ts';

const ASAAS_CYCLES = { month: 'MONTHLY', year: 'YEARLY' } as const satisfies Record<
  SubscriptionCycle,
  string
>;

const customerSchema = z.object({ id: z.string().regex(/^cus_[A-Za-z0-9]{1,64}$/) });
const subscriptionSchema = z.object({ id: z.string().regex(/^sub_[A-Za-z0-9]{1,64}$/) });

interface AsaasSubscriptionOrder {
  subscriberId: string;
  name: string;
  email: string;
  document: string;
  amountMinor: number;
  cycle: SubscriptionCycle;
  nextDueDate: string;
  askCard: boolean;
  description: string;
}

type AsaasSubscriptionResult =
  | { ok: true; customerId: string; subscriptionId: string }
  | { ok: false; reason: 'rejected' | 'unavailable' };

export async function startAsaasSubscription(
  account: AsaasAccount,
  order: AsaasSubscriptionOrder,
): Promise<AsaasSubscriptionResult> {
  let customerId: string | undefined;
  try {
    const customer = await asaasCall(
      account,
      'POST',
      '/v3/customers',
      {
        name: order.name,
        cpfCnpj: order.document,
        email: order.email,
        externalReference: order.subscriberId,
      },
      customerSchema,
    );
    customerId = customer.id;
    const subscription = await asaasCall(
      account,
      'POST',
      '/v3/subscriptions',
      {
        customer: customer.id,
        billingType: order.askCard ? 'CREDIT_CARD' : 'UNDEFINED',
        value: order.amountMinor / 100,
        nextDueDate: order.nextDueDate,
        cycle: ASAAS_CYCLES[order.cycle],
        description: order.description,
        externalReference: order.subscriberId,
      },
      subscriptionSchema,
    );
    return { ok: true, customerId: customer.id, subscriptionId: subscription.id };
  } catch (error) {
    if (!(error instanceof AsaasCallError)) throw error;
    if (customerId) await removeCustomer(account, customerId);
    return { ok: false, reason: error.reason === 'rejected' ? 'rejected' : 'unavailable' };
  }
}

async function removeCustomer(account: AsaasAccount, customerId: string) {
  const host = ASAAS_HOSTS[account.environment];
  const http = createHttpClient([host], account.fetcher, CALL_TIMEOUT_MS);
  await http(`https://${host}/v3/customers/${customerId}`, {
    method: 'DELETE',
    headers: asaasClientHeaders(account.apiKey),
  }).catch(() => undefined);
}
