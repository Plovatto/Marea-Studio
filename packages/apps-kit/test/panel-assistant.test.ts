import { describe, expect, it } from 'vitest';
import {
  answerIntent,
  assistantAnswerSchema,
  assistantChoices,
  assistantIntentSchema,
  assistantPath,
  totalsForModel,
  type AssistantIntent,
  type PanelTotals,
} from '../src/index.ts';

const totals: PanelTotals = {
  plans: {
    byStatus: { active: 7, trial: 3, past_due: 2, canceled: 9 },
    monthlyMinor: 123_400,
    overdueCharges: 4,
    pendingCharges: 5,
  },
  contact: { total: 12, unread: 6 },
  mailing: 31,
};

const ids = assistantIntentSchema.options;

describe('panel assistant intents', () => {
  it('lists a closed set that ends with unknown and gives the model a hint for each id', () => {
    expect(ids).toContain('unknown');
    expect(assistantChoices().map(({ id }) => id)).toEqual(ids);
    for (const { hint } of assistantChoices()) expect(hint.length).toBeGreaterThan(10);
    expect(assistantIntentSchema.safeParse('delete_everything').success).toBe(false);
  });

  it.each<[AssistantIntent, number]>([
    ['plans_active', 7],
    ['plans_trial', 3],
    ['plans_past_due', 2],
    ['plans_monthly', 123_400],
    ['plans_overdue_charges', 4],
    ['plans_pending_charges', 5],
    ['messages_new', 6],
    ['messages_total', 12],
    ['mailing_total', 31],
  ])('answers %s with the total of the visible module', (intent, value) => {
    expect(answerIntent(intent, totals)).toEqual({ intent, available: true, value });
  });

  it.each<AssistantIntent>([
    'home_open',
    'subscribers_open',
    'charges_open',
    'settings_open',
    'messages_open',
    'mailing_open',
  ])('opens a screen for %s without a number', (intent) => {
    expect(answerIntent(intent, totals)).toEqual({ intent, available: true, value: null });
    expect(assistantPath(intent)).not.toBeNull();
  });

  it('reports a module that is off or not allowed as unavailable, with no number', () => {
    const onlyMailing: PanelTotals = { mailing: 31 };

    for (const intent of ids.filter((id) => !id.startsWith('mailing') && id !== 'home_open')) {
      expect(answerIntent(intent, onlyMailing)).toEqual({ intent, available: false, value: null });
    }
    expect(answerIntent('mailing_total', onlyMailing)).toMatchObject({
      available: true,
      value: 31,
    });
    expect(answerIntent('home_open', {})).toMatchObject({ available: true });
  });

  it('counts zero for a status nobody has and keeps unknown without a screen', () => {
    const empty: PanelTotals = {
      plans: { byStatus: {}, monthlyMinor: 0, overdueCharges: 0, pendingCharges: 0 },
    };

    expect(answerIntent('plans_trial', empty)).toEqual({
      intent: 'plans_trial',
      available: true,
      value: 0,
    });
    expect(answerIntent('unknown', totals)).toEqual({
      intent: 'unknown',
      available: false,
      value: null,
    });
    expect(assistantPath('unknown')).toBeNull();
  });

  it('only builds answers the schema accepts', () => {
    for (const intent of ids) {
      expect(assistantAnswerSchema.safeParse(answerIntent(intent, totals)).success).toBe(true);
    }
    expect(
      assistantAnswerSchema.safeParse({
        intent: 'unknown',
        available: true,
        value: null,
        text: 'x',
      }).success,
    ).toBe(false);
  });

  it('gives the model counts and sums only, and nothing for modules that are not visible', () => {
    expect(totalsForModel(totals)).toEqual({
      plans: {
        activeSubscribers: 7,
        trialSubscribers: 3,
        pastDueSubscribers: 2,
        monthlyRevenueMinor: 123_400,
        overdueCharges: 4,
        pendingCharges: 5,
      },
      contact: { newMessages: 6, totalMessages: 12 },
      mailing: { contacts: 31 },
    });
    expect(totalsForModel({ mailing: 0 })).toEqual({ mailing: { contacts: 0 } });
    expect(totalsForModel({})).toEqual({});
    const values = JSON.stringify(totalsForModel(totals)).match(/"[^"]*":("[^"]*"|[^,}]*)/g) ?? [];
    for (const pair of values) expect(pair).not.toMatch(/:"/);
  });
});
