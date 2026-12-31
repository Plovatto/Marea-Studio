import { describe, expect, it, vi } from 'vitest';
import {
  asaasWebhookToken,
  firstDueDate,
  listPlanChoices,
  quotePlan,
  readAsaasEvent,
  sameToken,
  startAsaasSubscription,
  subscribeSchema,
} from '../src/index.ts';
import { plan, published } from './fixtures.ts';

describe('plan quote', () => {
  it('prices monthly and yearly with the discount', () => {
    expect(quotePlan(published(), { planId: 'basic00001', cycle: 'month' })).toEqual({
      planName: 'Plan basic00001',
      amountMinor: 1000,
      trialDays: 0,
      askCard: false,
    });
    expect(quotePlan(published(), { planId: 'basic00001', cycle: 'year' })?.amountMinor).toBe(9600);
  });

  it('carries the trial days and card rule when the trial is on', () => {
    const site = published({ trial: { on: true, days: 7, askCard: true } });
    expect(quotePlan(site, { planId: 'basic00001', cycle: 'month' })).toMatchObject({
      trialDays: 7,
      askCard: true,
    });
  });

  it.each([
    ['app off', published({}, undefined, false), 'basic00001', 'month'],
    ['unknown plan', published(), 'nothere001', 'month'],
    ['free plan', published(), 'free000001', 'month'],
    [
      'yearly on monthly billing',
      published({ billing: { cycle: 'mensal', annualDiscount: 0 } }),
      'basic00001',
      'year',
    ],
    [
      'monthly on yearly billing',
      published({ billing: { cycle: 'anual', annualDiscount: 0 } }),
      'basic00001',
      'month',
    ],
    [
      'price on request',
      published({}, [{ ...plan('basic00001', 0), price: { type: 'on_request' } }]),
      'basic00001',
      'month',
    ],
    [
      'yearly plan period',
      published({}, [plan('basic00001', 1000, { period: 'year' })]),
      'basic00001',
      'month',
    ],
    [
      'other currency',
      published({}, [
        plan('basic00001', 1000, {
          price: { type: 'amount', amount_minor: 1000, currency: 'USD' },
        }),
      ]),
      'basic00001',
      'month',
    ],
    ['broken json', null, 'basic00001', 'month'],
    ['hidden section', published({}, undefined, true, { hidden: true }), 'basic00001', 'month'],
    [
      'hidden plan list',
      published({}, undefined, true, { hide: { itens: true } }),
      'basic00001',
      'year',
    ],
    ['section stripped from the page', { ...published(), sections: [] }, 'basic00001', 'month'],
    [
      'app pointing at another section',
      published({ sectionId: 'other00001' }),
      'basic00001',
      'month',
    ],
    [
      'section without the hidden flag',
      { ...published(), sections: [{ id: 'pricing0001', type: 'pricing', items: [] }] },
      'basic00001',
      'month',
    ],
  ] as const)('refuses %s', (_label, site, planId, cycle) => {
    expect(quotePlan(site, { planId, cycle })).toBeUndefined();
  });
});

describe('plan choices', () => {
  it('lists every plan and cycle that can be bought', () => {
    expect(listPlanChoices(published()).map(({ planId, cycle }) => `${planId}:${cycle}`)).toEqual([
      'basic00001:month',
      'basic00001:year',
    ]);
  });

  it.each([
    ['hidden section', { hidden: true }],
    ['hidden plan list', { hide: { itens: true } }],
  ])('still lists the plans of a %s for the owner panel', (_label, section) => {
    expect(listPlanChoices(published({}, undefined, true, section))).toHaveLength(2);
  });

  it.each([
    ['hidden section', { hidden: true }],
    ['hidden plan list', { hide: { itens: true } }],
  ])('quotes a plan of a %s for the owner, never for a visitor', (_label, section) => {
    const site = published({}, undefined, true, section);
    const choice = { planId: 'basic00001', cycle: 'month' } as const;
    expect(quotePlan(site, choice, 'owner')?.amountMinor).toBe(1000);
    expect(quotePlan(site, choice, 'visitor')).toBeUndefined();
    expect(quotePlan(site, choice)).toBeUndefined();
  });

  it('answers the same for a repeated request', () => {
    const site = published({}, undefined, true, { hidden: true });
    const choice = { planId: 'basic00001', cycle: 'month' } as const;
    expect(quotePlan(site, choice)).toBeUndefined();
    expect(quotePlan(site, choice)).toBeUndefined();
  });
});

describe('subscribe input', () => {
  const valid = {
    planId: 'basic00001',
    cycle: 'month',
    name: 'Ana',
    email: 'ana@example.test',
    document: '52998224725',
    turnstile: 'token',
  };

  it('accepts a CPF or CNPJ made of digits only', () => {
    expect(subscribeSchema.safeParse(valid).success).toBe(true);
    expect(subscribeSchema.safeParse({ ...valid, document: '11222333000181' }).success).toBe(true);
  });

  it.each([
    { document: '123.456.789-01' },
    { document: '1234567890' },
    { document: '12345678901' },
    { document: '11111111111' },
    { document: '11222333000180' },
    { email: 'nope' },
    { name: ' ' },
    { cycle: 'week' },
    { turnstile: '' },
    { planId: 'BASIC' },
    { extra: true },
  ])('refuses %o', (patch) => {
    expect(subscribeSchema.safeParse({ ...valid, ...patch }).success).toBe(false);
  });
});

describe('first due date', () => {
  it('counts the trial days in the Sao Paulo calendar', () => {
    const lateNightUtc = Date.UTC(2026, 0, 31, 2);
    expect(firstDueDate(lateNightUtc, 0)).toBe('2026-01-30');
    expect(firstDueDate(lateNightUtc, 7)).toBe('2026-02-06');
  });
});

describe('webhook token', () => {
  it('derives one token per site and compares in full', async () => {
    const a = await asaasWebhookToken('s'.repeat(40), 'site-a');
    const b = await asaasWebhookToken('s'.repeat(40), 'site-b');
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toBe(b);
    expect(sameToken(a, a)).toBe(true);
    expect(sameToken(b, a)).toBe(false);
    expect(sameToken(a.slice(0, 63), a)).toBe(false);
    expect(sameToken('', a)).toBe(false);
  });
});

const payment = (event: string, extra: Record<string, unknown> = {}) => ({
  id: 'evt_05b708f961d739ea7eba7e4db318f621',
  event,
  dateCreated: '2026-02-01 10:00:00',
  payment: {
    id: 'pay_1',
    subscription: 'sub_abc123',
    value: 19.9,
    dueDate: '2026-02-05',
    ...extra,
  },
});

describe('Asaas events', () => {
  it.each([
    ['PAYMENT_CREATED', 'pending'],
    ['PAYMENT_CONFIRMED', 'paid'],
    ['PAYMENT_RECEIVED', 'paid'],
    ['PAYMENT_OVERDUE', 'overdue'],
    ['PAYMENT_REFUNDED', 'refunded'],
    ['PAYMENT_DELETED', 'canceled'],
  ])('maps %s to %s', (event, status) => {
    expect(readAsaasEvent(payment(event))).toEqual({
      kind: 'charge',
      charge: {
        paymentId: 'pay_1',
        subscriptionId: 'sub_abc123',
        status,
        amountMinor: 1990,
        dueDate: '2026-02-05',
        at: Date.UTC(2026, 1, 1, 10),
      },
    });
  });

  it.each(['SUBSCRIPTION_DELETED', 'SUBSCRIPTION_INACTIVATED'])('reads %s as a cancel', (event) => {
    expect(
      readAsaasEvent({
        id: 'evt_1',
        event,
        dateCreated: '2026-02-01 10:00:00',
        subscription: { id: 'sub_abc123' },
      }),
    ).toEqual({
      kind: 'cancel',
      cancel: { subscriptionId: 'sub_abc123', at: Date.UTC(2026, 1, 1, 10) },
    });
  });

  it('reads SUBSCRIPTION_CREATED as a link to the subscriber in externalReference', () => {
    const subscriberId = '01890000-0000-7000-8000-000000000001';
    const created = (externalReference: unknown) => ({
      id: 'evt_2',
      event: 'SUBSCRIPTION_CREATED',
      dateCreated: '2026-02-01 10:00:00',
      subscription: { id: 'sub_abc123', customer: 'cus_000001', externalReference },
    });
    expect(readAsaasEvent(created(subscriberId))).toEqual({
      kind: 'link',
      link: { subscriberId, customerId: 'cus_000001', subscriptionId: 'sub_abc123' },
    });
    expect(readAsaasEvent(created('someone-else'))).toEqual({ kind: 'ignored' });
    expect(readAsaasEvent(created(null))).toEqual({ kind: 'ignored' });
  });

  it('ignores other events and charges outside a subscription', () => {
    expect(readAsaasEvent(payment('PAYMENT_BANK_SLIP_VIEWED'))).toEqual({ kind: 'ignored' });
    expect(readAsaasEvent(payment('PAYMENT_RECEIVED', { subscription: undefined }))).toEqual({
      kind: 'ignored',
    });
    expect(readAsaasEvent(payment('PAYMENT_RECEIVED', { value: -1 }))).toEqual({ kind: 'ignored' });
  });

  it.each([
    null,
    {},
    { ...payment('PAYMENT_RECEIVED'), dateCreated: '2026-02-01T10:00:00Z' },
    { ...payment('PAYMENT_RECEIVED'), id: 'bad id' },
  ])('refuses the malformed envelope %#', (body) => {
    expect(readAsaasEvent(body)).toBeUndefined();
  });
});

const urlOf = (input: unknown) => (input instanceof URL ? input.href : '');

const textOf = (body: unknown) => (typeof body === 'string' ? body : '');

const answer = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

const order = {
  subscriberId: '01890000-0000-7000-8000-000000000001',
  name: 'Ana',
  email: 'ana@example.test',
  document: '12345678901',
  amountMinor: 1990,
  cycle: 'year' as const,
  nextDueDate: '2026-02-08',
  askCard: true,
  description: 'Pro',
};

describe('Asaas subscription', () => {
  it('creates the customer, then the subscription, with the account key', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(() => answer(200, { id: 'cus_000005401844' }))
      .mockImplementationOnce(() => answer(200, { id: 'sub_VXJBYgP2u0eO', status: 'ACTIVE' }));
    const result = await startAsaasSubscription(
      { apiKey: 'k'.repeat(30), environment: 'sandbox', fetcher },
      order,
    );
    expect(result).toEqual({
      ok: true,
      customerId: 'cus_000005401844',
      subscriptionId: 'sub_VXJBYgP2u0eO',
    });
    const [customerCall, subscriptionCall] = fetcher.mock.calls;
    expect(urlOf(customerCall?.[0])).toBe('https://api-sandbox.asaas.com/v3/customers');
    expect(urlOf(subscriptionCall?.[0])).toBe('https://api-sandbox.asaas.com/v3/subscriptions');
    expect(JSON.parse(textOf(subscriptionCall?.[1]?.body))).toEqual({
      customer: 'cus_000005401844',
      billingType: 'CREDIT_CARD',
      value: 19.9,
      nextDueDate: '2026-02-08',
      cycle: 'YEARLY',
      description: 'Pro',
      externalReference: order.subscriberId,
    });
    expect(new Headers(subscriptionCall?.[1]?.headers).get('access_token')).toBe('k'.repeat(30));
  });

  it.each([
    [400, 'rejected'],
    [401, 'unavailable'],
    [500, 'unavailable'],
  ] as const)('answers %i from Asaas as %s', async (status, reason) => {
    const fetcher = vi.fn<typeof fetch>(() => answer(status, { errors: [] }));
    const result = await startAsaasSubscription(
      { apiKey: 'k'.repeat(30), environment: 'production', fetcher },
      { ...order, askCard: false },
    );
    expect(result).toEqual({ ok: false, reason });
    expect(urlOf(fetcher.mock.calls[0]?.[0])).toBe('https://api.asaas.com/v3/customers');
  });

  it('removes the new customer when the subscription call fails', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(() => answer(200, { id: 'cus_000005401844' }))
      .mockImplementationOnce(() => answer(500, { errors: [] }))
      .mockImplementationOnce(() => answer(200, { deleted: true, id: 'cus_000005401844' }));
    const result = await startAsaasSubscription(
      { apiKey: 'k'.repeat(30), environment: 'sandbox', fetcher },
      order,
    );
    expect(result).toEqual({ ok: false, reason: 'unavailable' });
    expect(urlOf(fetcher.mock.calls[2]?.[0])).toBe(
      'https://api-sandbox.asaas.com/v3/customers/cus_000005401844',
    );
    expect(fetcher.mock.calls[2]?.[1]?.method).toBe('DELETE');
  });

  it('still answers when removing the customer fails too', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(() => answer(200, { id: 'cus_000005401844' }))
      .mockImplementationOnce(() => answer(400, { errors: [] }))
      .mockImplementationOnce(() => Promise.reject(new Error('down')));
    expect(
      await startAsaasSubscription(
        { apiKey: 'k'.repeat(30), environment: 'sandbox', fetcher },
        order,
      ),
    ).toEqual({ ok: false, reason: 'rejected' });
  });

  it('treats a network failure or an odd body as unavailable', async () => {
    const down = vi.fn<typeof fetch>(() => Promise.reject(new Error('down')));
    const odd = vi.fn<typeof fetch>(() => answer(200, { id: 'cliente' }));
    for (const fetcher of [down, odd]) {
      expect(
        await startAsaasSubscription(
          { apiKey: 'k'.repeat(30), environment: 'sandbox', fetcher },
          order,
        ),
      ).toEqual({ ok: false, reason: 'unavailable' });
    }
  });
});
