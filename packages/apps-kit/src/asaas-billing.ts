import { createHttpClient } from '@marea/http';
import type { SubscriptionCycle } from '@marea/schema';
import { z } from 'zod';
import { ASAAS_HOSTS, asaasClientHeaders, type AsaasEnvironment } from './asaas.ts';

const CALL_TIMEOUT_MS = 8_000;

const ASAAS_CYCLES = { month: 'MONTHLY', year: 'YEARLY' } as const satisfies Record<
  SubscriptionCycle,
  string
>;

const customerSchema = z.object({ id: z.string().regex(/^cus_[A-Za-z0-9]{1,64}$/) });
const subscriptionSchema = z.object({ id: z.string().regex(/^sub_[A-Za-z0-9]{1,64}$/) });

interface AsaasAccount {
  apiKey: string;
  environment: AsaasEnvironment;
  fetcher?: typeof fetch | undefined;
}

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

class AsaasCallError extends Error {
  readonly reason: 'rejected' | 'unavailable';

  constructor(reason: 'rejected' | 'unavailable') {
    super(`asaas call ${reason}`);
    this.name = 'AsaasCallError';
    this.reason = reason;
  }
}

async function post<T>(
  account: AsaasAccount,
  path: string,
  body: Record<string, unknown>,
  schema: z.ZodType<T>,
): Promise<T> {
  const host = ASAAS_HOSTS[account.environment];
  const http = createHttpClient([host], account.fetcher, CALL_TIMEOUT_MS);
  let response: Response;
  try {
    response = await http(`https://${host}${path}`, {
      method: 'POST',
      headers: { ...asaasClientHeaders(account.apiKey), 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new AsaasCallError('unavailable');
  }
  if (response.status === 400) throw new AsaasCallError('rejected');
  if (!response.ok) throw new AsaasCallError('unavailable');
  const parsed = schema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) throw new AsaasCallError('unavailable');
  return parsed.data;
}

export async function startAsaasSubscription(
  account: AsaasAccount,
  order: AsaasSubscriptionOrder,
): Promise<AsaasSubscriptionResult> {
  let customerId: string | undefined;
  try {
    const customer = await post(
      account,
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
    const subscription = await post(
      account,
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
    return { ok: false, reason: error.reason };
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
