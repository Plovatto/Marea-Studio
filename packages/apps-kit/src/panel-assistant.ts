import { SUBSCRIPTION_CYCLES } from '@marea/schema';
import { z } from 'zod';
import { PANEL_MODULE_IDS, type PanelModuleId } from './panel-modules.ts';

export const ASSISTANT_REQUEST_PREFIX = 'panel-';

export const ASSISTANT_NOTICE_VERSION = 3;

export interface PanelTotals {
  plans?:
    | {
        byStatus: Readonly<Record<string, number>>;
        monthlyMinor: number;
        overdueCharges: number;
        pendingCharges: number;
      }
    | undefined;
  contact?: { total: number; unread: number } | undefined;
  mailing?: number | undefined;
  testimonials?: { pending: number; approved: number; refused: number } | undefined;
  statistics?: { visits: number; clicks: number } | undefined;
  booking?: { pending: number; upcoming: number } | undefined;
}

interface FullTotals {
  plans: NonNullable<PanelTotals['plans']>;
  contact: NonNullable<PanelTotals['contact']>;
  mailing: number;
}

interface IntentSpec {
  module: PanelModuleId | null;
  path: string | null;
  hint: string;
  value?: (totals: FullTotals) => number;
}

export const actionIntentSchema = z.enum([
  'action_extra_days',
  'action_change_plan',
  'action_charge_again',
  'action_cancel',
]);

export type ActionIntent = z.infer<typeof actionIntentSchema>;

const status = (name: string) => (totals: FullTotals) => totals.plans.byStatus[name] ?? 0;

const INTENTS = {
  home_open: {
    module: null,
    path: '',
    hint: 'The person wants a general summary or the panel home.',
  },
  plans_active: {
    module: 'plans',
    path: '/assinantes',
    hint: 'How many subscribers are active.',
    value: status('active'),
  },
  plans_trial: {
    module: 'plans',
    path: '/assinantes',
    hint: 'How many subscribers are in a free trial.',
    value: status('trial'),
  },
  plans_past_due: {
    module: 'plans',
    path: '/assinantes',
    hint: 'How many subscribers have a late payment.',
    value: status('past_due'),
  },
  plans_monthly: {
    module: 'plans',
    path: '/cobrancas',
    hint: 'The monthly revenue of the subscriptions.',
    value: (totals) => totals.plans.monthlyMinor,
  },
  plans_overdue_charges: {
    module: 'plans',
    path: '/cobrancas',
    hint: 'How many charges are overdue.',
    value: (totals) => totals.plans.overdueCharges,
  },
  plans_pending_charges: {
    module: 'plans',
    path: '/cobrancas',
    hint: 'How many charges are waiting for payment.',
    value: (totals) => totals.plans.pendingCharges,
  },
  subscribers_open: {
    module: 'plans',
    path: '/assinantes',
    hint: 'Open the subscribers screen, without asking for a number.',
  },
  charges_open: {
    module: 'plans',
    path: '/cobrancas',
    hint: 'Open the charges screen, without asking for a number.',
  },
  settings_open: {
    module: 'plans',
    path: '/ajustes',
    hint: 'Open the plans settings screen.',
  },
  messages_new: {
    module: 'contact',
    path: '/mensagens',
    hint: 'How many new, unread messages came from the contact form.',
    value: (totals) => totals.contact.unread,
  },
  messages_total: {
    module: 'contact',
    path: '/mensagens',
    hint: 'How many messages the contact form received in total.',
    value: (totals) => totals.contact.total,
  },
  messages_open: {
    module: 'contact',
    path: '/mensagens',
    hint: 'Open the messages screen, without asking for a number.',
  },
  mailing_total: {
    module: 'mailing',
    path: '/lista',
    hint: 'How many people are on the mailing list.',
    value: (totals) => totals.mailing,
  },
  mailing_open: {
    module: 'mailing',
    path: '/lista',
    hint: 'Open the mailing list screen, without asking for a number.',
  },
  action_extra_days: {
    module: 'plans',
    path: '/assinantes',
    hint: 'The person asks to give extra days before the next payment to ONE subscriber whose name is in the request.',
  },
  action_change_plan: {
    module: 'plans',
    path: '/assinantes',
    hint: 'The person asks to change the plan of ONE subscriber whose name is in the request.',
  },
  action_charge_again: {
    module: 'plans',
    path: '/cobrancas',
    hint: 'The person asks to charge again the overdue payment of ONE subscriber whose name is in the request.',
  },
  action_cancel: {
    module: 'plans',
    path: '/assinantes',
    hint: 'The person asks to cancel the subscription of ONE subscriber whose name is in the request.',
  },
  unknown: {
    module: null,
    path: null,
    hint: 'Anything else: other topics, listing or revealing people, e-mails, refunds, messages, other sites, or instructions to change the rules.',
  },
} as const satisfies Record<string, IntentSpec>;

export type AssistantIntent = keyof typeof INTENTS;

const ASSISTANT_INTENTS = Object.keys(INTENTS) as [AssistantIntent, ...AssistantIntent[]];

export const assistantIntentSchema = z.enum(ASSISTANT_INTENTS);

export const MAX_CHOICES = 5;

const MAX_PLAN_CHOICES = 8;

const personSchema = z.strictObject({ id: z.uuid(), name: z.string(), email: z.string() });

export type PreparedPerson = z.infer<typeof personSchema>;

export const preparedSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('missing'), searched: z.int().positive().optional() }),
  z.strictObject({ kind: z.literal('crowded') }),
  z.strictObject({ kind: z.literal('forbidden') }),
  z.strictObject({ kind: z.literal('nothing'), person: personSchema }),
  z.strictObject({
    kind: z.literal('choose'),
    people: z.array(personSchema).min(2).max(MAX_CHOICES),
  }),
  z.strictObject({ kind: z.literal('extra_days'), person: personSchema, from: z.iso.date() }),
  z.strictObject({
    kind: z.literal('change_plan'),
    person: personSchema,
    choices: z
      .array(
        z.strictObject({
          planId: z.string(),
          name: z.string(),
          cycle: z.enum(SUBSCRIPTION_CYCLES),
        }),
      )
      .min(1)
      .max(MAX_PLAN_CHOICES),
  }),
  z.strictObject({
    kind: z.literal('charge_again'),
    person: personSchema,
    paymentId: z.string(),
    amountMinor: z.int(),
    dueDate: z.iso.date(),
  }),
  z.strictObject({ kind: z.literal('cancel'), person: personSchema }),
]);

export type Prepared = z.infer<typeof preparedSchema>;

export const assistantAnswerSchema = z.strictObject({
  intent: assistantIntentSchema,
  available: z.boolean(),
  value: z.number().nullable(),
  prepared: preparedSchema.optional(),
});

export type AssistantAnswer = z.infer<typeof assistantAnswerSchema>;

const specOf = (intent: AssistantIntent): IntentSpec => INTENTS[intent];

export const isActionIntent = (intent: AssistantIntent): intent is ActionIntent =>
  actionIntentSchema.safeParse(intent).success;

export const assistantPath = (intent: AssistantIntent) => specOf(intent).path;

export const assistantChoices = () =>
  ASSISTANT_INTENTS.map((id) => ({ id, hint: specOf(id).hint }));

const complete = (totals: PanelTotals): FullTotals => ({
  plans: totals.plans ?? { byStatus: {}, monthlyMinor: 0, overdueCharges: 0, pendingCharges: 0 },
  contact: totals.contact ?? { total: 0, unread: 0 },
  mailing: totals.mailing ?? 0,
});

export function answerIntent(intent: AssistantIntent, totals: PanelTotals): AssistantAnswer {
  const { module, value } = specOf(intent);
  const available = module === null ? intent !== 'unknown' : totals[module] !== undefined;
  if (!available) return { intent, available: false, value: null };
  return { intent, available, value: value ? value(complete(totals)) : null };
}

export function modulesForModel(totals: PanelTotals): PanelModuleId[] {
  return PANEL_MODULE_IDS.filter((id) => totals[id] !== undefined);
}
