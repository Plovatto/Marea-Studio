import { describe, expect, it } from 'vitest';
import {
  answerIntent,
  assistantAnswerSchema,
  assistantChoices,
  assistantIntentSchema,
  assistantPath,
  modulesForModel,
  ASSISTANT_NOTICE_VERSION,
  ASSISTANT_REQUEST_PREFIX,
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

  it('gives the model only the names of the modules that are on, never a number', () => {
    expect(modulesForModel(totals)).toEqual(['plans', 'contact', 'mailing']);
    expect(modulesForModel({ mailing: 0 })).toEqual(['mailing']);
    expect(modulesForModel({ plans: undefined, contact: { total: 0, unread: 0 } })).toEqual([
      'contact',
    ]);
    expect(
      modulesForModel({ ...totals, testimonials: { pending: 1, approved: 2, refused: 0 } }),
    ).toEqual(['plans', 'contact', 'mailing', 'testimonials']);
    expect(modulesForModel({})).toEqual([]);
    expect(JSON.stringify(modulesForModel(totals))).not.toMatch(/\d/);
  });

  it('marks the requests of the panel with the prefix the database keeps apart', () => {
    expect(ASSISTANT_REQUEST_PREFIX).toBe('panel-');
    expect(ASSISTANT_NOTICE_VERSION).toBeGreaterThan(0);
  });
});
