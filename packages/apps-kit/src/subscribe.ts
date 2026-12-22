import {
  planFitsApp,
  plansConfigSchema,
  SUBSCRIPTION_CYCLES,
  yearlyAmountMinor,
  type SubscriptionCycle,
} from '@marea/schema';
import { z } from 'zod';

export const subscribeSchema = z.strictObject({
  planId: z.string().regex(/^[a-z0-9]{10,24}$/),
  cycle: z.enum(SUBSCRIPTION_CYCLES),
  name: z.string().trim().min(1).max(100),
  email: z.email().max(254),
  document: z.string().regex(/^(?:\d{11}|\d{14})$/),
  turnstile: z.string().min(1).max(2048),
});

const hostedPlans = z.object({
  apps: z.object({
    plans: z.object({ enabled: z.literal(true), config: plansConfigSchema }),
  }),
  sections: z.array(z.object({ id: z.string(), type: z.string(), items: z.unknown() })),
});

const planItem = z.object({
  id: z.string(),
  name: z.string(),
  period: z.string(),
  price: z.discriminatedUnion('type', [
    z.object({ type: z.literal('amount'), amount_minor: z.int(), currency: z.string() }),
    z.object({ type: z.literal('on_request') }),
  ]),
});

const CYCLES_OF_BILLING = {
  mensal: ['month'],
  anual: ['year'],
  ambos: ['month', 'year'],
} as const satisfies Record<string, readonly SubscriptionCycle[]>;

interface PlanQuote {
  planName: string;
  amountMinor: number;
  trialDays: number;
  askCard: boolean;
}

export function quotePlan(
  published: unknown,
  choice: { planId: string; cycle: SubscriptionCycle },
): PlanQuote | undefined {
  const site = hostedPlans.safeParse(published);
  if (!site.success) return undefined;
  const { config } = site.data.apps.plans;
  const section = site.data.sections.find((entry) => entry.id === config.sectionId);
  const items = z.array(planItem).safeParse(section?.items);
  const plan = items.success ? items.data.find((entry) => entry.id === choice.planId) : undefined;
  if (!plan || !planFitsApp(plan) || plan.price.type !== 'amount') return undefined;
  if (plan.price.currency !== 'BRL') return undefined;
  const cycles: readonly SubscriptionCycle[] = CYCLES_OF_BILLING[config.billing.cycle];
  if (!cycles.includes(choice.cycle)) return undefined;
  const amountMinor =
    choice.cycle === 'year'
      ? yearlyAmountMinor(plan.price.amount_minor, config.billing.annualDiscount)
      : plan.price.amount_minor;
  if (amountMinor < 1) return undefined;
  return config.trial.on
    ? {
        planName: plan.name,
        amountMinor,
        trialDays: config.trial.days,
        askCard: config.trial.askCard,
      }
    : { planName: plan.name, amountMinor, trialDays: 0, askCard: false };
}

export function listPlanChoices(published: unknown) {
  const site = hostedPlans.safeParse(published);
  if (!site.success) return [];
  const { config } = site.data.apps.plans;
  const section = site.data.sections.find((entry) => entry.id === config.sectionId);
  const items = z.array(planItem).safeParse(section?.items);
  const cycles: readonly SubscriptionCycle[] = CYCLES_OF_BILLING[config.billing.cycle];
  return (items.success ? items.data : []).flatMap((plan) =>
    cycles
      .filter((cycle) => quotePlan(published, { planId: plan.id, cycle }))
      .map((cycle) => ({ planId: plan.id, name: plan.name, cycle })),
  );
}

const DAY_MS = 24 * 60 * 60 * 1000;

const brazilDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export const firstDueDate = (now: number, trialDays: number) =>
  brazilDate.format(new Date(now + trialDays * DAY_MS));
