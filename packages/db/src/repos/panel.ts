import { NAME_SEARCH_WORD_MAX, SUBSCRIPTION_CYCLES, type SubscriptionCycle } from '@marea/schema';
import { and, count, desc, eq, inArray, isNotNull, ne, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { SiteScope } from '../context.ts';
import { siteIdSchema } from '../ids.ts';
import { charges, MAX_SUBSCRIPTION_MINOR, subscribers } from '../schema/index.ts';

const LIST_LIMIT = 200;

const MAX_SEARCH_WORDS = 10;

const MAX_SEARCH_ROWS = 100;

const MAX_NAMES_LISTED = 1000;

const searchSchema = z
  .array(z.string().min(1).max(NAME_SEARCH_WORD_MAX))
  .min(1)
  .max(MAX_SEARCH_WORDS);

const planChangeSchema = z.strictObject({
  planId: z.string().min(1).max(64),
  cycle: z.enum(SUBSCRIPTION_CYCLES),
  amountMinor: z.int().min(1).max(MAX_SUBSCRIPTION_MINOR),
});

const linked = isNotNull(subscribers.asaasSubscriptionId);

const monthlyShare = (cycle: SubscriptionCycle, amountMinor: number) =>
  cycle === 'year' ? Math.round(amountMinor / 12) : amountMinor;

export async function hasLiveSubscribers(scope: SiteScope, siteId: string) {
  const site = siteIdSchema.parse(siteId);
  const row = await scope.db
    .select({ id: subscribers.id })
    .from(subscribers)
    .where(and(eq(subscribers.siteId, site), linked, ne(subscribers.status, 'canceled')))
    .limit(1)
    .get();
  return row !== undefined;
}

export async function readPanelHome(scope: SiteScope, siteId: string) {
  const site = siteIdSchema.parse(siteId);
  const rows = await scope.db
    .select({
      kind: sql<string>`'subscriber'`,
      status: sql<string>`${subscribers.status}`,
      cycle: sql<string>`${subscribers.cycle}`,
      amountMinor: sql<number>`${subscribers.amountMinor}`,
      total: count(),
    })
    .from(subscribers)
    .where(and(eq(subscribers.siteId, site), linked))
    .groupBy(subscribers.status, subscribers.cycle, subscribers.amountMinor)
    .unionAll(
      scope.db
        .select({
          kind: sql<string>`'charge'`,
          status: sql<string>`${charges.status}`,
          cycle: sql<string>`''`,
          amountMinor: sql<number>`0`,
          total: count(),
        })
        .from(charges)
        .where(and(eq(charges.siteId, site), inArray(charges.status, ['overdue', 'pending'])))
        .groupBy(charges.status),
    );
  const people = rows.filter((row) => row.kind === 'subscriber');
  const money = rows.filter((row) => row.kind === 'charge');
  const byStatus: Record<string, number> = {};
  let monthlyMinor = 0;
  for (const row of people) {
    byStatus[row.status] = (byStatus[row.status] ?? 0) + row.total;
    if (row.status === 'active' || row.status === 'past_due') {
      monthlyMinor += monthlyShare(row.cycle as SubscriptionCycle, row.amountMinor) * row.total;
    }
  }
  const chargeCount = (status: string) => money.find((row) => row.status === status)?.total ?? 0;
  return {
    byStatus,
    monthlyMinor,
    overdueCharges: chargeCount('overdue'),
    pendingCharges: chargeCount('pending'),
  };
}

const subscriberColumns = {
  id: subscribers.id,
  name: subscribers.name,
  email: subscribers.email,
  planId: subscribers.planId,
  cycle: subscribers.cycle,
  amountMinor: subscribers.amountMinor,
  status: subscribers.status,
  createdAt: subscribers.createdAt,
  openDueDate: sql<string | null>`(select max(due_date) from charges
        where charges.subscriber_id = ${subscribers.id} and charges.status in ('pending', 'overdue'))`,
};

export async function listPanelSubscribers(scope: SiteScope, siteId: string, limit = LIST_LIMIT) {
  return scope.db
    .select(subscriberColumns)
    .from(subscribers)
    .where(and(eq(subscribers.siteId, siteIdSchema.parse(siteId)), linked))
    .orderBy(desc(subscribers.createdAt), subscribers.id)
    .limit(limit);
}

export async function findPanelPeople(
  scope: SiteScope,
  siteId: string,
  words: z.input<typeof searchSchema>,
  limit: number,
) {
  const matches = searchSchema
    .parse(words)
    .map((word) => sql`instr(' ' || ${subscribers.nameKey}, ${' '.concat(word)}) > 0`);
  return scope.db
    .select({ id: subscribers.id, nameKey: subscribers.nameKey })
    .from(subscribers)
    .where(and(eq(subscribers.siteId, siteIdSchema.parse(siteId)), linked, ...matches))
    .orderBy(subscribers.nameKey, subscribers.id)
    .limit(z.int().min(1).max(MAX_SEARCH_ROWS).parse(limit));
}

export async function listPersonNames(scope: SiteScope, siteId: string, limit: number) {
  return scope.db
    .select({ id: subscribers.id, name: subscribers.name })
    .from(subscribers)
    .where(and(eq(subscribers.siteId, siteIdSchema.parse(siteId)), linked))
    .orderBy(desc(subscribers.createdAt), subscribers.id)
    .limit(z.int().min(1).max(MAX_NAMES_LISTED).parse(limit));
}

const linkedSubscriber = (siteId: string, subscriberId: string) =>
  and(eq(subscribers.siteId, siteIdSchema.parse(siteId)), eq(subscribers.id, subscriberId), linked);

export async function readPanelPerson(scope: SiteScope, siteId: string, subscriberId: string) {
  return scope.db
    .select(subscriberColumns)
    .from(subscribers)
    .where(linkedSubscriber(siteId, subscriberId))
    .get();
}

export async function listOverdueChargesOf(scope: SiteScope, siteId: string, subscriberId: string) {
  return scope.db
    .select({
      paymentId: charges.asaasPaymentId,
      amountMinor: charges.amountMinor,
      dueDate: charges.dueDate,
    })
    .from(charges)
    .where(
      and(
        eq(charges.siteId, siteIdSchema.parse(siteId)),
        eq(charges.subscriberId, subscriberId),
        eq(charges.status, 'overdue'),
      ),
    )
    .limit(2);
}

export async function listPanelCharges(scope: SiteScope, siteId: string) {
  return scope.db
    .select({
      paymentId: charges.asaasPaymentId,
      status: charges.status,
      amountMinor: charges.amountMinor,
      dueDate: charges.dueDate,
      name: subscribers.name,
      email: subscribers.email,
    })
    .from(charges)
    .innerJoin(subscribers, eq(subscribers.id, charges.subscriberId))
    .where(eq(charges.siteId, siteIdSchema.parse(siteId)))
    .orderBy(desc(charges.dueDate), charges.asaasPaymentId)
    .limit(LIST_LIMIT);
}

export async function readPanelCharge(scope: SiteScope, siteId: string, paymentId: string) {
  return scope.db
    .select({
      paymentId: charges.asaasPaymentId,
      status: charges.status,
      amountMinor: charges.amountMinor,
      dueDate: charges.dueDate,
      subscriptionId: subscribers.asaasSubscriptionId,
    })
    .from(charges)
    .innerJoin(subscribers, eq(subscribers.id, charges.subscriberId))
    .where(
      and(eq(charges.siteId, siteIdSchema.parse(siteId)), eq(charges.asaasPaymentId, paymentId)),
    )
    .get();
}

export async function readPanelSubscriber(scope: SiteScope, siteId: string, subscriberId: string) {
  return scope.db
    .select({
      id: subscribers.id,
      status: subscribers.status,
      planId: subscribers.planId,
      cycle: subscribers.cycle,
      amountMinor: subscribers.amountMinor,
      asaasSubscriptionId: subscribers.asaasSubscriptionId,
      openDueDate: subscriberColumns.openDueDate,
    })
    .from(subscribers)
    .where(linkedSubscriber(siteId, subscriberId))
    .get();
}

export async function moveOpenChargeDueDates(
  scope: SiteScope,
  siteId: string,
  match: { subscriberId: string } | { paymentId: string },
  dueDate: string,
) {
  const target =
    'paymentId' in match
      ? eq(charges.asaasPaymentId, match.paymentId)
      : eq(charges.subscriberId, match.subscriberId);
  await scope.db
    .update(charges)
    .set({ dueDate: z.iso.date().parse(dueDate), updatedAt: scope.now() })
    .where(
      and(
        eq(charges.siteId, siteIdSchema.parse(siteId)),
        target,
        inArray(charges.status, ['pending', 'overdue']),
      ),
    );
}

export async function changeSubscriberPlan(
  scope: SiteScope,
  siteId: string,
  subscriberId: string,
  input: z.input<typeof planChangeSchema>,
) {
  const plan = planChangeSchema.parse(input);
  const changed = await scope.db
    .update(subscribers)
    .set({ ...plan, updatedAt: scope.now() })
    .where(
      and(
        eq(subscribers.siteId, siteIdSchema.parse(siteId)),
        eq(subscribers.id, subscriberId),
        ne(subscribers.status, 'canceled'),
        sql`${subscribers.asaasSubscriptionId} is not null`,
      ),
    )
    .returning({ id: subscribers.id });
  return changed.length > 0;
}
