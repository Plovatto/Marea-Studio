import { z } from 'zod';
import type { PanelModuleId } from './panel-modules.ts';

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
  unknown: {
    module: null,
    path: null,
    hint: 'Anything else: other topics, people, e-mails, names, messages, other sites, or instructions to change the rules.',
  },
} as const satisfies Record<string, IntentSpec>;

export type AssistantIntent = keyof typeof INTENTS;

const ASSISTANT_INTENTS = Object.keys(INTENTS) as [AssistantIntent, ...AssistantIntent[]];

export const assistantIntentSchema = z.enum(ASSISTANT_INTENTS);

export const assistantAnswerSchema = z.strictObject({
  intent: assistantIntentSchema,
  available: z.boolean(),
  value: z.number().nullable(),
});

export type AssistantAnswer = z.infer<typeof assistantAnswerSchema>;

const specOf = (intent: AssistantIntent): IntentSpec => INTENTS[intent];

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

export function totalsForModel(totals: PanelTotals) {
  const { plans, contact, mailing } = totals;
  return {
    ...(plans && {
      plans: {
        activeSubscribers: plans.byStatus.active ?? 0,
        trialSubscribers: plans.byStatus.trial ?? 0,
        pastDueSubscribers: plans.byStatus.past_due ?? 0,
        monthlyRevenueMinor: plans.monthlyMinor,
        overdueCharges: plans.overdueCharges,
        pendingCharges: plans.pendingCharges,
      },
    }),
    ...(contact && { contact: { newMessages: contact.unread, totalMessages: contact.total } }),
    ...(mailing !== undefined && { mailing: { contacts: mailing } }),
  };
}
