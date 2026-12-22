import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addDays,
  addMonths,
  listPlanChoices,
  mayManagePlans,
  panelActionSchema,
  refundAsaasPayment,
  reissueAsaasPayment,
  removeAsaasSubscription,
  updateAsaasSubscription,
} from '../src/index.ts';
import { plan, published } from './fixtures.ts';

const SUBSCRIBER = '01890000-0000-7000-8000-0000000000a1';

interface Seen {
  method: string;
  path: string;
  body: string;
}

const seen: Seen[] = [];

const respond = (status: number, body: unknown = { id: 'x', deleted: true }) =>
  vi.fn<typeof fetch>(async (input, init) => {
    const request = new Request(input, init);
    seen.push({
      method: request.method,
      path: new URL(request.url).pathname,
      body: await request.text(),
    });
    return Response.json(body, { status });
  });

const account = (fetcher: typeof fetch) => ({
  apiKey: `asaas_${'a'.repeat(30)}`,
  environment: 'sandbox' as const,
  fetcher,
});

beforeEach(() => {
  seen.length = 0;
});

describe('panel dates', () => {
  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });

  it('adds a month keeping the day, or the last day of a shorter month', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15');
  });
});

describe('panel actions', () => {
  it('lets only the owner and finance manage plans', () => {
    expect(['owner', 'financeiro'].map(mayManagePlans)).toEqual([true, true]);
    expect(['equipe', 'other', ''].map(mayManagePlans)).toEqual([false, false, false]);
  });

  it('accepts each action with its exact fields and rejects the rest', () => {
    const ok = [
      { action: 'extra_days', subscriberId: SUBSCRIBER, days: 7, from: '2026-02-01' },
      { action: 'free_month', subscriberId: SUBSCRIBER, from: '2026-02-01' },
      { action: 'change_plan', subscriberId: SUBSCRIBER, planId: 'basic00001', cycle: 'year' },
      { action: 'charge_again', paymentId: 'pay_1' },
      { action: 'cancel', subscriberId: SUBSCRIBER, confirm: true },
      { action: 'refund', paymentId: 'pay_1', confirm: true },
    ];
    expect(ok.map((input) => panelActionSchema.safeParse(input).success)).toEqual(
      ok.map(() => true),
    );
    const bad = [
      { action: 'extra_days', subscriberId: SUBSCRIBER, days: 0, from: '2026-02-01' },
      { action: 'extra_days', subscriberId: SUBSCRIBER, days: 61, from: '2026-02-01' },
      { action: 'extra_days', subscriberId: SUBSCRIBER, days: 1.5, from: '2026-02-01' },
      { action: 'extra_days', subscriberId: SUBSCRIBER, days: 7, from: 'tomorrow' },
      { action: 'cancel', subscriberId: SUBSCRIBER },
      { action: 'cancel', subscriberId: SUBSCRIBER, confirm: false },
      { action: 'refund', paymentId: 'pay_1' },
      { action: 'refund', paymentId: '../x', confirm: true },
      { action: 'charge_again', paymentId: 'pay_1', extra: 1 },
      { action: 'delete_all' },
    ];
    expect(bad.map((input) => panelActionSchema.safeParse(input).success)).toEqual(
      bad.map(() => false),
    );
  });
});

describe('Asaas management calls', () => {
  it('updates a subscription with the changed fields and the pending payments flag', async () => {
    const fetcher = respond(200);

    const result = await updateAsaasSubscription(account(fetcher), 'sub_1', {
      nextDueDate: '2026-03-01',
      amountMinor: 9990,
      cycle: 'year',
    });

    expect(result).toEqual({ ok: true });
    expect(seen[0]).toMatchObject({ method: 'PUT', path: '/v3/subscriptions/sub_1' });
    expect(JSON.parse(seen[0]?.body ?? '')).toEqual({
      updatePendingPayments: true,
      nextDueDate: '2026-03-01',
      value: 99.9,
      cycle: 'YEARLY',
    });
  });

  it('removes a subscription, refunds and reissues a payment on the documented paths', async () => {
    const fetcher = respond(200);

    await removeAsaasSubscription(account(fetcher), 'sub_1');
    await refundAsaasPayment(account(fetcher), 'pay_1');
    await reissueAsaasPayment(account(fetcher), 'pay_1', {
      amountMinor: 4990,
      dueDate: '2026-03-04',
    });

    expect(seen.map((call) => [call.method, call.path])).toEqual([
      ['DELETE', '/v3/subscriptions/sub_1'],
      ['POST', '/v3/payments/pay_1/refund'],
      ['PUT', '/v3/payments/pay_1'],
    ]);
    expect(JSON.parse(seen[2]?.body ?? '')).toEqual({
      billingType: 'UNDEFINED',
      value: 49.9,
      dueDate: '2026-03-04',
    });
  });

  it('tells rejected, missing and unavailable apart', async () => {
    const run = (status: number) => removeAsaasSubscription(account(respond(status)), 'sub_1');

    expect(await run(400)).toEqual({ ok: false, reason: 'rejected' });
    expect(await run(404)).toEqual({ ok: false, reason: 'missing' });
    expect(await run(500)).toEqual({ ok: false, reason: 'unavailable' });
    expect(await removeAsaasSubscription(account(respond(200, { odd: true })), 'sub_1')).toEqual({
      ok: false,
      reason: 'unavailable',
    });
    const down = vi.fn<typeof fetch>(() => Promise.reject(new Error('network')));
    expect(await refundAsaasPayment(account(down), 'pay_1')).toEqual({
      ok: false,
      reason: 'unavailable',
    });
  });

  it('refuses ids that could change the path', async () => {
    const fetcher = respond(200);

    await expect(refundAsaasPayment(account(fetcher), '../customers')).rejects.toThrow();
    await expect(removeAsaasSubscription(account(fetcher), 'sub_1/../x')).rejects.toThrow();
    expect(fetcher).not.toHaveBeenCalled();
  });
});

describe('plan choices', () => {
  const site = (cycle: string) =>
    published({ billing: { cycle, annualDiscount: cycle === 'ambos' ? 10 : 0 } }, [
      plan('basic00001', 1000, { name: 'Basic' }),
      { id: 'ask0000001', name: 'Ask', period: 'month', price: { type: 'on_request' } },
    ]);

  it('lists each payable plan for each allowed cycle, skipping plans on request', () => {
    expect(listPlanChoices(site('ambos'))).toEqual([
      { planId: 'basic00001', name: 'Basic', cycle: 'month' },
      { planId: 'basic00001', name: 'Basic', cycle: 'year' },
    ]);
    expect(listPlanChoices(site('anual'))).toEqual([
      { planId: 'basic00001', name: 'Basic', cycle: 'year' },
    ]);
    expect(listPlanChoices(null)).toEqual([]);
  });
});
