import {
  addDays,
  addMonths,
  asaasEnvironmentSchema,
  asaasSecretBinding,
  firstDueDate,
  listPlanChoices,
  mayManagePlans,
  panelActionSchema,
  quotePlan,
  REISSUE_DAYS,
  refundAsaasPayment,
  reissueAsaasPayment,
  removeAsaasSubscription,
  updateAsaasSubscription,
  type AsaasAccount,
  type AsaasManageResult,
  type PanelAction,
  type PanelModuleId,
} from '@marea/apps-kit';
import { decryptSecret } from '@marea/crypto';
import {
  applyCancelEvent,
  applyChargeEvent,
  changeSubscriberPlan,
  countBookings,
  countMailingContacts,
  countTestimonials,
  listPanelCharges,
  listPanelSubscribers,
  moveOpenChargeDueDates,
  readFormMessageCounts,
  readPanelCharge,
  readPanelHome,
  readPanelSubscriber,
  readSiteAppSecret,
  type SiteScope,
} from '@marea/db';
import type { ErrorCode } from '@marea/i18n';
import { LIMITS } from '@marea/schema';
import { productFormsClosed } from '../apps/visitor-limits.server.ts';
import { appEnv } from '../auth/services.server.ts';
import { masterKey } from '../auth/master-key.server.ts';
import { openPanel, scopeOf } from './panel.server.ts';
import { homeStatistics } from './statistics-panel.server.ts';

const APP_ID = 'plans';
const FROM_RANGE_DAYS = 400;

const refused = (error: ErrorCode) => ({ ok: false, error }) as const;
const done = { ok: true } as const;

export async function panelCards(panel: Readonly<{ siteId: string; modules: PanelModuleId[] }>) {
  return {
    plans: panel.modules.includes('plans')
      ? await readPanelHome(scopeOf(), panel.siteId)
      : undefined,
    contact: panel.modules.includes('contact')
      ? await readFormMessageCounts(scopeOf(), panel.siteId, LIMITS.panelHomeCount)
      : undefined,
    mailing: panel.modules.includes('mailing')
      ? await countMailingContacts(scopeOf(), panel.siteId, LIMITS.panelHomeCount)
      : undefined,
    testimonials: panel.modules.includes('testimonials')
      ? await countTestimonials(scopeOf(), panel.siteId, LIMITS.panelHomeCount)
      : undefined,
    booking: panel.modules.includes('booking')
      ? await countBookings(scopeOf(), panel.siteId, Date.now(), LIMITS.panelHomeCount)
      : undefined,
    statistics: panel.modules.includes('statistics')
      ? await homeStatistics(panel.siteId)
      : undefined,
  } satisfies Record<PanelModuleId, unknown>;
}

const VISITOR_FORM_MODULES: readonly PanelModuleId[] = [
  'contact',
  'mailing',
  'testimonials',
  'booking',
];

const formsClosedFor = (modules: readonly PanelModuleId[]) =>
  modules.some((module) => VISITOR_FORM_MODULES.includes(module))
    ? productFormsClosed(appEnv().DB, Date.now())
    : Promise.resolve(false);

export async function panelHome(userId: string, rawSiteId: string | undefined) {
  const { panel } = await openPanel(userId, rawSiteId);
  const [cards, formsClosed] = await Promise.all([
    panelCards(panel),
    formsClosedFor(panel.modules),
  ]);
  return { ...panel, cards, formsClosed };
}

export async function panelSubscribers(userId: string, rawSiteId: string | undefined) {
  const { panel, published } = await openPanel(userId, rawSiteId, 'plans');
  return {
    ...panel,
    today: firstDueDate(Date.now(), 0),
    choices: listPlanChoices(published),
    canManage: mayManagePlans(panel.role),
    subscribers: await listPanelSubscribers(scopeOf(), panel.siteId),
  };
}

export async function panelCharges(userId: string, rawSiteId: string | undefined) {
  const { panel } = await openPanel(userId, rawSiteId, 'plans');
  return {
    ...panel,
    canManage: mayManagePlans(panel.role),
    charges: await listPanelCharges(scopeOf(), panel.siteId),
  };
}

export async function panelSettings(userId: string, rawSiteId: string | undefined) {
  const { panel } = await openPanel(userId, rawSiteId, 'plans');
  const stored = await readSiteAppSecret(scopeOf(), panel.siteId, APP_ID);
  const environment = asaasEnvironmentSchema.safeParse(stored?.environment);
  return {
    ...panel,
    canManage: mayManagePlans(panel.role),
    asaas:
      stored && environment.success ? { last4: stored.last4, environment: environment.data } : null,
  };
}

async function accountOf(scope: SiteScope, siteId: string): Promise<AsaasAccount | undefined> {
  const master = masterKey();
  const stored = master ? await readSiteAppSecret(scope, siteId, APP_ID) : undefined;
  const environment = asaasEnvironmentSchema.safeParse(stored?.environment);
  if (!master || !stored || !environment.success) return undefined;
  const apiKey = await decryptSecret(master, stored.ciphertext, asaasSecretBinding(siteId));
  return apiKey ? { apiKey, environment: environment.data } : undefined;
}

function answer(result: AsaasManageResult, onDone: () => Promise<unknown>) {
  if (result.ok) return onDone().then(() => done);
  return Promise.resolve(
    refused(result.reason === 'rejected' ? 'subscribe.rejected' : 'asaas.unavailable'),
  );
}

const notFound = () => new Response(null, { status: 404 });

interface Ctx {
  scope: SiteScope;
  siteId: string;
  account: AsaasAccount;
  published: unknown;
  now: number;
}

async function shiftDueDate(
  ctx: Ctx,
  action: PanelAction & { action: 'extra_days' | 'free_month' },
) {
  const { scope, siteId, now } = ctx;
  const subscriber = await readPanelSubscriber(scope, siteId, action.subscriberId);
  if (!subscriber?.asaasSubscriptionId) throw notFound();
  if (subscriber.status === 'canceled') return refused('panel.state_invalid');
  const today = firstDueDate(now, 0);
  if (
    action.from < addDays(today, -FROM_RANGE_DAYS) ||
    action.from > addDays(today, FROM_RANGE_DAYS)
  ) {
    return refused('request.invalid');
  }
  const nextDueDate =
    action.action === 'extra_days' ? addDays(action.from, action.days) : addMonths(action.from, 1);
  const openDueDate = subscriber.openDueDate ?? today;
  if (action.from !== openDueDate) {
    return openDueDate === nextDueDate ? done : refused('panel.due_date_changed');
  }
  const result = await updateAsaasSubscription(ctx.account, subscriber.asaasSubscriptionId, {
    nextDueDate,
  });
  return answer(result, () =>
    moveOpenChargeDueDates(scope, siteId, { subscriberId: subscriber.id }, nextDueDate),
  );
}

async function changePlan(ctx: Ctx, action: PanelAction & { action: 'change_plan' }) {
  const { scope, siteId } = ctx;
  const subscriber = await readPanelSubscriber(scope, siteId, action.subscriberId);
  if (!subscriber?.asaasSubscriptionId) throw notFound();
  if (subscriber.status === 'canceled') return refused('panel.state_invalid');
  const quote = quotePlan(ctx.published, action);
  if (!quote) return refused('subscribe.unavailable');
  const plan = { planId: action.planId, cycle: action.cycle, amountMinor: quote.amountMinor };
  if (subscriber.planId === plan.planId && subscriber.cycle === plan.cycle) return done;
  const result = await updateAsaasSubscription(ctx.account, subscriber.asaasSubscriptionId, {
    amountMinor: plan.amountMinor,
    cycle: plan.cycle,
  });
  return answer(result, () => changeSubscriberPlan(scope, siteId, subscriber.id, plan));
}

async function cancel(ctx: Ctx, action: PanelAction & { action: 'cancel' }) {
  const { scope, siteId, now } = ctx;
  const subscriber = await readPanelSubscriber(scope, siteId, action.subscriberId);
  if (!subscriber?.asaasSubscriptionId) throw notFound();
  if (subscriber.status === 'canceled') return done;
  const subscriptionId = subscriber.asaasSubscriptionId;
  const result = await removeAsaasSubscription(ctx.account, subscriptionId);
  const gone = result.ok || result.reason === 'missing';
  return answer(gone ? done : result, () =>
    applyCancelEvent(scope, siteId, { subscriptionId, at: now }),
  );
}

async function chargeAgain(ctx: Ctx, action: PanelAction & { action: 'charge_again' }) {
  const { scope, siteId, now } = ctx;
  const charge = await readPanelCharge(scope, siteId, action.paymentId);
  if (!charge) throw notFound();
  if (charge.status !== 'overdue') return refused('panel.state_invalid');
  const dueDate = addDays(firstDueDate(now, 0), REISSUE_DAYS);
  const result = await reissueAsaasPayment(ctx.account, charge.paymentId, {
    amountMinor: charge.amountMinor,
    dueDate,
  });
  return answer(result, () =>
    moveOpenChargeDueDates(scope, siteId, { paymentId: charge.paymentId }, dueDate),
  );
}

async function refund(ctx: Ctx, action: PanelAction & { action: 'refund' }) {
  const { scope, siteId, now } = ctx;
  const charge = await readPanelCharge(scope, siteId, action.paymentId);
  if (!charge?.subscriptionId) throw notFound();
  if (charge.status === 'refunded') return done;
  if (charge.status !== 'paid') return refused('panel.state_invalid');
  const result = await refundAsaasPayment(ctx.account, charge.paymentId);
  const { subscriptionId } = charge;
  return answer(result, () =>
    applyChargeEvent(scope, siteId, {
      paymentId: charge.paymentId,
      subscriptionId,
      status: 'refunded',
      amountMinor: charge.amountMinor,
      dueDate: charge.dueDate,
      at: now,
    }),
  );
}

function perform(ctx: Ctx, action: PanelAction) {
  switch (action.action) {
    case 'extra_days':
    case 'free_month':
      return shiftDueDate(ctx, action);
    case 'change_plan':
      return changePlan(ctx, action);
    case 'cancel':
      return cancel(ctx, action);
    case 'charge_again':
      return chargeAgain(ctx, action);
    case 'refund':
      return refund(ctx, action);
  }
}

export async function runPanelAction(
  userId: string,
  rawSiteId: string | undefined,
  input: unknown,
) {
  const {
    panel: { siteId, role },
    published,
  } = await openPanel(userId, rawSiteId, 'plans');
  if (!mayManagePlans(role)) return refused('request.forbidden');
  const parsed = panelActionSchema.safeParse(input);
  if (!parsed.success) return refused('request.invalid');
  const scope = scopeOf();
  const account = await accountOf(scope, siteId);
  if (!account) return refused('subscribe.unavailable');
  return perform({ scope, siteId, account, published, now: Date.now() }, parsed.data);
}
