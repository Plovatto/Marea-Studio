import { describe, expect, it } from 'vitest';
import {
  billingCycles,
  documentDigits,
  isValidDocument,
  planAmountMinor,
  subscribeAnswerSchema,
  subscriberEmail,
  subscriberName,
  type PlansConfig,
} from '../src/index.ts';

const billing = (patch: Partial<PlansConfig['billing']> = {}): PlansConfig['billing'] => ({
  cycle: 'ambos',
  annualDiscount: 20,
  ...patch,
});

const plan = (
  price: { type: string; amount_minor?: number; currency?: string },
  period = 'month',
) => ({
  period,
  price,
});

const monthly = plan({ type: 'amount', amount_minor: 2900, currency: 'BRL' });

describe('CPF and CNPJ', () => {
  it.each(['52998224725', '12345678909', '11222333000181', '12345678000195'])(
    'accepts %s',
    (value) => {
      expect(isValidDocument(value)).toBe(true);
    },
  );

  it.each([
    '',
    '1234567890',
    '123456789012',
    '12345678901',
    '52998224726',
    '11222333000180',
    '00000000000',
    '11111111111',
    '00000000000000',
    '529.982.247-25',
    '5299822472a',
  ])('refuses %j', (value) => {
    expect(isValidDocument(value)).toBe(false);
  });

  it('keeps only the digits of what the person typed', () => {
    expect(documentDigits('529.982.247-25')).toBe('52998224725');
    expect(documentDigits('11.222.333/0001-81')).toBe('11222333000181');
    expect(documentDigits(' ab ')).toBe('');
  });
});

describe('subscriber name and e-mail', () => {
  it('trims the name and bounds it to 1 to 100 characters', () => {
    expect(subscriberName.parse('  Ana  ')).toBe('Ana');
    expect(subscriberName.safeParse('   ').success).toBe(false);
    expect(subscriberName.safeParse('a'.repeat(100)).success).toBe(true);
    expect(subscriberName.safeParse('a'.repeat(101)).success).toBe(false);
  });

  it('bounds the e-mail to 254 characters', () => {
    const long = `${'a'.repeat(64)}@${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(61)}.com`;

    expect(subscriberEmail.safeParse('ana@example.test').success).toBe(true);
    expect(subscriberEmail.safeParse('nope').success).toBe(false);
    expect(long.length).toBeGreaterThan(254);
    expect(subscriberEmail.safeParse(long).success).toBe(false);
  });
});

describe('amount of a plan for a billing cycle', () => {
  it('lists the cycles of each billing choice', () => {
    expect(billingCycles('mensal')).toEqual(['month']);
    expect(billingCycles('anual')).toEqual(['year']);
    expect(billingCycles('ambos')).toEqual(['month', 'year']);
  });

  it('charges the monthly price, or twelve months minus the yearly discount', () => {
    expect(planAmountMinor(monthly, billing(), 'month')).toBe(2900);
    expect(planAmountMinor(monthly, billing(), 'year')).toBe(27840);
    expect(planAmountMinor(monthly, billing({ annualDiscount: 0 }), 'year')).toBe(34800);
  });

  it('refuses a cycle the billing does not offer', () => {
    expect(
      planAmountMinor(monthly, billing({ cycle: 'mensal', annualDiscount: 0 }), 'year'),
    ).toBeUndefined();
    expect(
      planAmountMinor(monthly, billing({ cycle: 'anual', annualDiscount: 0 }), 'month'),
    ).toBeUndefined();
  });

  it.each([
    ['on request', plan({ type: 'on_request' })],
    ['yearly', plan({ type: 'amount', amount_minor: 2900, currency: 'BRL' }, 'year')],
    ['once', plan({ type: 'amount', amount_minor: 2900, currency: 'BRL' }, 'once')],
    ['other currency', plan({ type: 'amount', amount_minor: 2900, currency: 'USD' })],
    ['free', plan({ type: 'amount', amount_minor: 0, currency: 'BRL' })],
  ])('has no amount for a %s plan', (_name, target) => {
    expect(planAmountMinor(target, billing(), 'month')).toBeUndefined();
  });
});

describe('subscribe answer', () => {
  it('reads a created subscription and each known error', () => {
    expect(subscribeAnswerSchema.safeParse({ ok: true, status: 'trial' }).success).toBe(true);
    expect(subscribeAnswerSchema.safeParse({ ok: true, status: 'pending' }).success).toBe(true);
    expect(subscribeAnswerSchema.safeParse({ error: 'subscribe.duplicate' }).success).toBe(true);
  });

  it.each([
    { ok: true, status: 'active' },
    { ok: false },
    { error: 'code.invalid' },
    { error: 'Something went wrong' },
    null,
    'ok',
  ])('refuses %j', (value) => {
    expect(subscribeAnswerSchema.safeParse(value).success).toBe(false);
  });
});
