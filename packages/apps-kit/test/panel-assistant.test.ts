import { describe, expect, it } from 'vitest';
import {
  actionIntentSchema,
  answerIntent,
  assistantAnswerSchema,
  assistantChoices,
  assistantIntentSchema,
  assistantPath,
  isActionIntent,
  matchPeople,
  modulesForModel,
  preparedSchema,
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

describe('panel assistant prepared actions', () => {
  const person = { id: '01890000-0000-7000-8000-0000000000a1', name: 'Ana', email: 'a@x.test' };

  it('offers exactly extra days, change plan, charge again and cancel, never a refund', () => {
    expect(actionIntentSchema.options).toEqual([
      'action_extra_days',
      'action_change_plan',
      'action_charge_again',
      'action_cancel',
    ]);
    expect(ids.filter(isActionIntent)).toEqual(actionIntentSchema.options);
    expect(ids.some((id) => id.includes('refund'))).toBe(false);
    expect(isActionIntent('plans_active')).toBe(false);
    expect(isActionIntent('unknown')).toBe(false);
  });

  it('ties every action to the plans module and its screen', () => {
    expect(answerIntent('action_cancel', totals)).toEqual({
      intent: 'action_cancel',
      available: true,
      value: null,
    });
    expect(answerIntent('action_charge_again', { mailing: 3 })).toMatchObject({
      available: false,
    });
    expect(assistantPath('action_charge_again')).toBe('/cobrancas');
    expect(assistantPath('action_extra_days')).toBe('/assinantes');
  });

  it.each([
    { kind: 'missing' },
    { kind: 'missing', searched: 1000 },
    { kind: 'crowded' },
    { kind: 'forbidden' },
    { kind: 'nothing', person },
    { kind: 'choose', people: [person, { ...person, id: crypto.randomUUID() }] },
    { kind: 'extra_days', person, from: '2026-01-31' },
    {
      kind: 'change_plan',
      person,
      choices: [{ planId: 'basic00001', name: 'Basic', cycle: 'month' }],
    },
    { kind: 'charge_again', person, paymentId: 'pay_1', amountMinor: 4990, dueDate: '2026-02-01' },
    { kind: 'cancel', person },
  ])('accepts the prepared card $kind', (card) => {
    expect(preparedSchema.safeParse(card).success).toBe(true);
    expect(
      assistantAnswerSchema.safeParse({
        intent: 'action_cancel',
        available: true,
        value: null,
        prepared: card,
      }).success,
    ).toBe(true);
  });

  it.each([
    ['an unknown kind', { kind: 'refund', person }],
    ['a zero search size', { kind: 'missing', searched: 0 }],
    ['an unknown field', { kind: 'cancel', person, confirm: true }],
    ['an unknown field on the person', { kind: 'cancel', person: { ...person, phone: '1' } }],
    ['a person without an id', { kind: 'cancel', person: { name: 'Ana', email: 'a@x.test' } }],
    ['one person to choose from', { kind: 'choose', people: [person] }],
    ['more people than the limit', { kind: 'choose', people: Array(6).fill(person) }],
    ['a bad date', { kind: 'extra_days', person, from: '31/01/2026' }],
    [
      'a fractional amount',
      { kind: 'charge_again', person, paymentId: 'p', amountMinor: 1.5, dueDate: '2026-02-01' },
    ],
  ])('rejects %s', (_name, card) => {
    expect(preparedSchema.safeParse(card).success).toBe(false);
  });

  it('finds people by every typed word, ignoring case and accents', () => {
    const people = [{ name: 'José Álvaro Silva' }, { name: 'Jose Pereira' }, { name: 'Ana Silva' }];

    expect(matchPeople(people, 'jose')).toHaveLength(2);
    expect(matchPeople(people, 'ÁLVARO silva')).toEqual([{ name: 'José Álvaro Silva' }]);
    expect(matchPeople(people, 'silva ana')).toEqual([{ name: 'Ana Silva' }]);
    expect(matchPeople(people, 'zeca')).toEqual([]);
  });

  it('matches word prefixes, so a short name is not found inside longer names', () => {
    const people = [
      { name: 'Mariana Costa' },
      { name: 'Luana Dias' },
      { name: 'Juliana Reis' },
      { name: 'Ana Souza' },
    ];

    expect(matchPeople(people, 'Ana')).toEqual([{ name: 'Ana Souza' }]);
    expect(matchPeople(people, 'ana so')).toEqual([{ name: 'Ana Souza' }]);
    expect(matchPeople(people, 'mari')).toEqual([{ name: 'Mariana Costa' }]);
    expect(matchPeople(people, 'iana')).toEqual([]);
  });

  it('puts the exact full name first, then the other matches in their order', () => {
    const people = [
      { name: 'Ana Lima' },
      { name: 'Ana Souza' },
      { name: 'ANA' },
      { name: 'Anabel' },
    ];

    expect(matchPeople(people, 'ana')).toEqual([
      { name: 'ANA' },
      { name: 'Ana Lima' },
      { name: 'Ana Souza' },
      { name: 'Anabel' },
    ]);
    expect(matchPeople(people, 'ana souza')).toEqual([{ name: 'Ana Souza' }]);
  });

  it('matches nobody for an empty search, so it never lists everyone', () => {
    const people = [{ name: 'Ana' }, { name: 'Caio' }];

    expect(matchPeople(people, '')).toEqual([]);
    expect(matchPeople(people, '   ')).toEqual([]);
  });
});
