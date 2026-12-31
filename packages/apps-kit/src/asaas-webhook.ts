import {
  asaasCustomerIdSchema,
  asaasPaymentIdSchema,
  asaasSubscriptionIdSchema,
  type ChargeStatus,
} from '@marea/schema';
import { z } from 'zod';

const encoder = new TextEncoder();

export async function asaasWebhookToken(secret: string, siteId: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign('HMAC', key, encoder.encode(`asaas-webhook:${siteId}`));
  return [...new Uint8Array(mac)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function sameToken(given: string, expected: string): boolean {
  const left = encoder.encode(given);
  const right = encoder.encode(expected);
  let difference = left.length ^ right.length;
  for (let index = 0; index < right.length; index += 1) {
    difference |= (left[index] ?? 0) ^ (right[index] ?? 0);
  }
  return difference === 0;
}

const CHARGE_EVENTS = {
  PAYMENT_CREATED: 'pending',
  PAYMENT_CONFIRMED: 'paid',
  PAYMENT_RECEIVED: 'paid',
  PAYMENT_OVERDUE: 'overdue',
  PAYMENT_REFUNDED: 'refunded',
  PAYMENT_DELETED: 'canceled',
} as const satisfies Record<string, ChargeStatus>;

const CANCEL_EVENTS = ['SUBSCRIPTION_DELETED', 'SUBSCRIPTION_INACTIVATED'];

const MAX_VALUE = 12_000_000;

const envelopeSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,100}$/),
  event: z.string().max(64),
  dateCreated: z.string().regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/),
});

const paymentSchema = z.object({
  payment: z.object({
    id: asaasPaymentIdSchema,
    subscription: asaasSubscriptionIdSchema,
    value: z.number().min(0).max(MAX_VALUE),
    dueDate: z.iso.date(),
  }),
});

const subscriptionSchema = z.object({ subscription: z.object({ id: asaasSubscriptionIdSchema }) });

const createdSchema = z.object({
  subscription: z.object({
    id: asaasSubscriptionIdSchema,
    customer: asaasCustomerIdSchema,
    externalReference: z.uuid(),
  }),
});

type AsaasEvent =
  | {
      kind: 'charge';
      charge: {
        paymentId: string;
        subscriptionId: string;
        status: ChargeStatus;
        amountMinor: number;
        dueDate: string;
        at: number;
      };
    }
  | { kind: 'cancel'; cancel: { subscriptionId: string; at: number } }
  | { kind: 'link'; link: { subscriberId: string; customerId: string; subscriptionId: string } }
  | { kind: 'ignored' };

const isChargeEvent = (event: string): event is keyof typeof CHARGE_EVENTS =>
  Object.hasOwn(CHARGE_EVENTS, event);

export function readAsaasEvent(body: unknown): AsaasEvent | undefined {
  const envelope = envelopeSchema.safeParse(body);
  if (!envelope.success) return undefined;
  const { event, dateCreated } = envelope.data;
  const at = Date.parse(`${dateCreated.replace(' ', 'T')}Z`);
  if (Number.isNaN(at)) return undefined;
  if (isChargeEvent(event)) {
    const charge = paymentSchema.safeParse(body);
    if (!charge.success) return { kind: 'ignored' };
    const { payment } = charge.data;
    return {
      kind: 'charge',
      charge: {
        paymentId: payment.id,
        subscriptionId: payment.subscription,
        status: CHARGE_EVENTS[event],
        amountMinor: Math.round(payment.value * 100),
        dueDate: payment.dueDate,
        at,
      },
    };
  }
  if (CANCEL_EVENTS.includes(event)) {
    const canceled = subscriptionSchema.safeParse(body);
    return canceled.success
      ? { kind: 'cancel', cancel: { subscriptionId: canceled.data.subscription.id, at } }
      : { kind: 'ignored' };
  }
  return event === 'SUBSCRIPTION_CREATED' ? readCreated(body) : { kind: 'ignored' };
}

function readCreated(body: unknown): AsaasEvent {
  const created = createdSchema.safeParse(body);
  if (!created.success) return { kind: 'ignored' };
  const { id, customer, externalReference } = created.data.subscription;
  return {
    kind: 'link',
    link: { subscriberId: externalReference, customerId: customer, subscriptionId: id },
  };
}
