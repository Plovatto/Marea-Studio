import {
  billingCycles,
  planAmountMinor,
  plansConfigSchema,
  subscriberDocument,
  subscriberEmail,
  subscriberName,
  SUBSCRIPTION_CYCLES,
  type SubscriptionCycle,
} from '@marea/schema';
import { z } from 'zod';
import { publishedSectionShape } from './published-host.ts';

export const subscribeSchema = z.strictObject({
  planId: z.string().regex(/^[a-z0-9]{10,24}$/),
  cycle: z.enum(SUBSCRIPTION_CYCLES),
  name: subscriberName,
  email: subscriberEmail,
  document: subscriberDocument,
  turnstile: z.string().min(1).max(2048),
});

const hostedPlans = z.object({
  apps: z.object({
    plans: z.object({ enabled: z.literal(true), config: plansConfigSchema }),
  }),
  sections: z.array(z.object({ ...publishedSectionShape, items: z.unknown() })),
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

interface PlanQuote {
  planName: string;
  amountMinor: number;
  trialDays: number;
  askCard: boolean;
}

type PlanView = 'visitor' | 'owner';

function listedPlans(published: unknown, view: PlanView) {
  const site = hostedPlans.safeParse(published);
  if (!site.success) return undefined;
  const { config } = site.data.apps.plans;
  const section = site.data.sections.find((entry) => entry.id === config.sectionId);
  if (section === undefined) return undefined;
  if (view === 'visitor' && (section.hidden || section.hide.itens === true)) return undefined;
  const items = z.array(planItem).safeParse(section.items);
  return items.success ? { config, items: items.data } : undefined;
}

export function quotePlan(
  published: unknown,
  choice: { planId: string; cycle: SubscriptionCycle },
  view: PlanView = 'visitor',
): PlanQuote | undefined {
  const shown = listedPlans(published, view);
  const plan = shown?.items.find((entry) => entry.id === choice.planId);
  const amountMinor = shown && plan && planAmountMinor(plan, shown.config.billing, choice.cycle);
  if (!shown || !plan || amountMinor === undefined) return undefined;
  const { trial } = shown.config;
  return trial.on
    ? { planName: plan.name, amountMinor, trialDays: trial.days, askCard: trial.askCard }
    : { planName: plan.name, amountMinor, trialDays: 0, askCard: false };
}

export function listPlanChoices(published: unknown) {
  const shown = listedPlans(published, 'owner');
  if (!shown) return [];
  const cycles = billingCycles(shown.config.billing.cycle);
  return shown.items.flatMap((plan) =>
    cycles
      .filter((cycle) => quotePlan(published, { planId: plan.id, cycle }, 'owner'))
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
