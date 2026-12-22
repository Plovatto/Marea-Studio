import {
  CHARGE_MOVES,
  CHARGE_STATUSES,
  LIMITS,
  SUBSCRIBER_MOVES,
  SUBSCRIBER_STATUS_OF_CHARGE,
  SUBSCRIPTION_CYCLES,
  type SubscriberStatus,
} from '@marea/schema';
import { and, eq, isNull, lte, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { batch, type SiteScope } from '../context.ts';
import { DbError } from '../errors.ts';
import { siteIdSchema, uuidv7 } from '../ids.ts';
import { charges, MAX_SUBSCRIPTION_MINOR, subscribers } from '../schema/index.ts';

const asaasCustomerIdSchema = z.string().regex(/^cus_[A-Za-z0-9]{1,64}$/);
const asaasSubscriptionIdSchema = z.string().regex(/^sub_[A-Za-z0-9]{1,64}$/);
const asaasPaymentIdSchema = z.string().regex(/^\w{1,100}$/);

const subscriberIdSchema = z.uuid();

const UNLINKED_TTL_MS = 24 * 60 * 60 * 1000;

const newSubscriberSchema = z.strictObject({
  planId: z.string().min(1).max(64),
  cycle: z.enum(SUBSCRIPTION_CYCLES),
  amountMinor: z.int().min(1).max(MAX_SUBSCRIPTION_MINOR),
  name: z.string().trim().min(1).max(100),
  email: z.email().max(254).toLowerCase(),
  trialDays: z.int().min(0).max(LIMITS.trialDays),
});

const timeSchema = z.int().min(0);

const chargeEventSchema = z.strictObject({
  paymentId: asaasPaymentIdSchema,
  subscriptionId: asaasSubscriptionIdSchema,
  status: z.enum(CHARGE_STATUSES),
  amountMinor: z.int().min(0).max(MAX_SUBSCRIPTION_MINOR),
  dueDate: z.iso.date(),
  at: timeSchema,
});

const cancelEventSchema = z.strictObject({
  subscriptionId: asaasSubscriptionIdSchema,
  at: timeSchema,
});

const asaasLinkSchema = z.strictObject({
  customerId: asaasCustomerIdSchema,
  subscriptionId: asaasSubscriptionIdSchema,
});

const isUnique = (error: unknown): boolean =>
  error instanceof Error &&
  (error.message.includes('UNIQUE constraint failed: subscribers.') || isUnique(error.cause));

const isMissingSite = (error: unknown): boolean =>
  error instanceof Error &&
  (error.message.includes('FOREIGN KEY constraint failed') || isMissingSite(error.cause));

const oneOf = (values: readonly string[]) =>
  sql.join(
    values.map((value) => sql`${value}`),
    sql`, `,
  );

const ofSite = (siteId: string, id: string) =>
  and(eq(subscribers.siteId, siteIdSchema.parse(siteId)), eq(subscribers.id, id));

export async function startSubscriber(
  scope: SiteScope,
  siteId: string,
  input: z.input<typeof newSubscriberSchema>,
) {
  const { trialDays, ...values } = newSubscriberSchema.parse(input);
  const now = scope.now();
  const id = uuidv7(now);
  const status: SubscriberStatus = trialDays > 0 ? 'trial' : 'pending';
  const site = siteIdSchema.parse(siteId);
  const expired = scope.db
    .delete(subscribers)
    .where(
      and(
        eq(subscribers.siteId, site),
        eq(subscribers.email, values.email),
        isNull(subscribers.asaasSubscriptionId),
        lte(subscribers.createdAt, now - UNLINKED_TTL_MS),
      ),
    );
  const insert = scope.db.insert(subscribers).values({
    id,
    siteId: site,
    ...values,
    currency: 'BRL',
    status,
    statusAt: 0,
    createdAt: now,
    updatedAt: now,
  });
  try {
    await batch(scope, [expired.getSQL(), insert.getSQL()]);
  } catch (error) {
    if (isUnique(error)) throw new DbError('CONFLICT');
    if (isMissingSite(error)) throw new DbError('NOT_FOUND');
    throw error;
  }
  return { id, status };
}

export async function linkAsaasSubscription(
  scope: SiteScope,
  siteId: string,
  subscriberId: string,
  link: z.input<typeof asaasLinkSchema>,
) {
  const { customerId, subscriptionId } = asaasLinkSchema.parse(link);
  const linked = await scope.db
    .update(subscribers)
    .set({
      asaasCustomerId: customerId,
      asaasSubscriptionId: subscriptionId,
      updatedAt: scope.now(),
    })
    .where(
      and(
        ofSite(siteId, subscriberIdSchema.parse(subscriberId)),
        or(
          isNull(subscribers.asaasSubscriptionId),
          and(
            eq(subscribers.asaasSubscriptionId, subscriptionId),
            eq(subscribers.asaasCustomerId, customerId),
          ),
        ),
      ),
    )
    .returning({ id: subscribers.id });
  return linked.length > 0;
}

export async function dropUnlinkedSubscriber(
  scope: SiteScope,
  siteId: string,
  subscriberId: string,
) {
  await scope.db
    .delete(subscribers)
    .where(
      and(
        ofSite(siteId, subscriberIdSchema.parse(subscriberId)),
        isNull(subscribers.asaasSubscriptionId),
      ),
    );
}

export async function readSubscriber(scope: SiteScope, siteId: string, subscriberId: string) {
  const id = subscriberIdSchema.safeParse(subscriberId);
  if (!id.success) return undefined;
  return scope.db
    .select({
      id: subscribers.id,
      planId: subscribers.planId,
      cycle: subscribers.cycle,
      amountMinor: subscribers.amountMinor,
      currency: subscribers.currency,
      status: subscribers.status,
      statusAt: subscribers.statusAt,
      asaasSubscriptionId: subscribers.asaasSubscriptionId,
    })
    .from(subscribers)
    .where(ofSite(siteId, id.data))
    .get();
}

export async function readCharges(scope: SiteScope, siteId: string, subscriberId: string) {
  return scope.db
    .select({
      paymentId: charges.asaasPaymentId,
      status: charges.status,
      amountMinor: charges.amountMinor,
      dueDate: charges.dueDate,
    })
    .from(charges)
    .where(
      and(eq(charges.siteId, siteIdSchema.parse(siteId)), eq(charges.subscriberId, subscriberId)),
    )
    .orderBy(charges.dueDate, charges.asaasPaymentId);
}

export async function applyChargeEvent(
  scope: SiteScope,
  siteId: string,
  input: z.input<typeof chargeEventSchema>,
) {
  const site = siteIdSchema.parse(siteId);
  const event = chargeEventSchema.parse(input);
  const now = scope.now();
  const upsert = sql`insert into charges (site_id, asaas_payment_id, subscriber_id, status,
      amount_minor, due_date, event_at, created_at, updated_at)
    select ${site}, ${event.paymentId}, id, ${event.status}, ${event.amountMinor},
      ${event.dueDate}, ${event.at}, ${now}, ${now}
    from subscribers where site_id = ${site} and asaas_subscription_id = ${event.subscriptionId}
    on conflict (site_id, asaas_payment_id) do update set status = excluded.status,
      amount_minor = excluded.amount_minor, due_date = excluded.due_date,
      event_at = excluded.event_at, updated_at = excluded.updated_at
    where charges.status || '>' || excluded.status in (${oneOf(CHARGE_MOVES)})`;
  const target =
    event.status === 'paid' || event.status === 'overdue'
      ? SUBSCRIBER_STATUS_OF_CHARGE[event.status]
      : undefined;
  const queries = [upsert];
  if (target) {
    queries.push(sql`update subscribers set status = ${target}, status_at = ${event.at},
        updated_at = ${now}
      where site_id = ${site} and asaas_subscription_id = ${event.subscriptionId}
        and changes() > 0 and status_at <= ${event.at}
        and status || '>' || ${target} in (${oneOf(SUBSCRIBER_MOVES)})
        and exists (select 1 from charges where site_id = ${site}
          and asaas_payment_id = ${event.paymentId} and status = ${event.status})`);
  }
  const [charge, subscriber] = await batch(scope, queries);
  return {
    charge: (charge?.meta.changes ?? 0) > 0,
    subscriber: (subscriber?.meta.changes ?? 0) > 0,
  };
}

export async function applyCancelEvent(
  scope: SiteScope,
  siteId: string,
  input: z.input<typeof cancelEventSchema>,
) {
  const event = cancelEventSchema.parse(input);
  const canceled = await scope.db
    .update(subscribers)
    .set({
      status: 'canceled',
      statusAt: sql`max(${subscribers.statusAt}, ${event.at})`,
      updatedAt: scope.now(),
    })
    .where(
      and(
        eq(subscribers.siteId, siteIdSchema.parse(siteId)),
        eq(subscribers.asaasSubscriptionId, event.subscriptionId),
        sql`${subscribers.status} <> 'canceled'`,
      ),
    )
    .returning({ id: subscribers.id });
  return canceled.length > 0;
}
