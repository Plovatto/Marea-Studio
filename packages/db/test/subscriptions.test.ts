import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import {
  applyCancelEvent,
  applyChargeEvent,
  dropUnlinkedSubscriber,
  linkAsaasSubscription,
  openSiteScope,
  readCharges,
  readSubscriber,
  startSubscriber,
} from '../src/index.ts';
import { ana, bia, clock, create, DAY, DB, useDatabase } from './setup.ts';

useDatabase();

const scope = () => openSiteScope({ d1: DB, now: () => clock.now });

const visitor = {
  planId: 'plan-pro',
  cycle: 'month' as const,
  amountMinor: 4990,
  name: ' Ana Souza ',
  email: 'Ana@Example.test',
  trialDays: 0,
};

const T = Date.UTC(2026, 1, 1, 12);

async function linked(siteId: string, subscriptionId = 'sub_abc123', email = visitor.email) {
  const { id } = await startSubscriber(scope(), siteId, { ...visitor, email });
  await linkAsaasSubscription(scope(), siteId, id, { customerId: 'cus_000001', subscriptionId });
  return id;
}

const charge = (status: 'pending' | 'paid' | 'overdue' | 'refunded' | 'canceled', at = T) => ({
  paymentId: 'pay_1',
  subscriptionId: 'sub_abc123',
  status,
  amountMinor: 4990,
  dueDate: '2026-02-01',
  at,
});

const statusOf = async (siteId: string, id: string) =>
  (await readSubscriber(scope(), siteId, id))?.status;

describe('subscribers', () => {
  it('starts pending without a trial and trial with one, storing trimmed and lowercased', async () => {
    const { id: siteId } = await create(ana(), 'ana-site');
    const plain = await startSubscriber(scope(), siteId, visitor);
    const trial = await startSubscriber(scope(), siteId, {
      ...visitor,
      email: 'b@example.test',
      trialDays: 7,
    });
    expect(plain.status).toBe('pending');
    expect(trial.status).toBe('trial');
    const row = await DB.prepare('select name, email, currency from subscribers where id = ?')
      .bind(plain.id)
      .first();
    expect(row).toEqual({ name: 'Ana Souza', email: 'ana@example.test', currency: 'BRL' });
  });

  it.each([
    ['empty name', { name: '  ' }],
    ['long name', { name: 'a'.repeat(101) }],
    ['bad e-mail', { email: 'nope' }],
    ['zero amount', { amountMinor: 0 }],
    ['fractional amount', { amountMinor: 10.5 }],
    ['unknown cycle', { cycle: 'week' }],
    ['trial over the limit', { trialDays: 31 }],
    ['unknown field', { coupon: 'x' }],
  ])('refuses %s', async (_label, patch) => {
    const { id: siteId } = await create(ana(), 'ana-site');
    const input = { ...visitor, ...patch } as typeof visitor;
    await expect(startSubscriber(scope(), siteId, input)).rejects.toBeInstanceOf(ZodError);
  });

  it('refuses a second open subscription with the same e-mail, in any case', async () => {
    const { id: siteId } = await create(ana(), 'ana-site');
    await startSubscriber(scope(), siteId, visitor);
    await expect(
      startSubscriber(scope(), siteId, { ...visitor, email: 'ANA@example.test' }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
  });

  it('allows the same e-mail again once the earlier one is canceled, and on another site', async () => {
    const { id: siteId } = await create(ana(), 'ana-site');
    const { id: otherSite } = await create(bia(), 'bia-site');
    await linked(siteId);
    await applyCancelEvent(scope(), siteId, { subscriptionId: 'sub_abc123', at: T });
    await expect(startSubscriber(scope(), siteId, visitor)).resolves.toMatchObject({});
    await expect(startSubscriber(scope(), otherSite, visitor)).resolves.toMatchObject({});
  });

  it('answers NOT_FOUND for a site that does not exist', async () => {
    await expect(
      startSubscriber(scope(), '01890000-0000-7000-8000-000000000000', visitor),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('links Asaas idempotently, never to other ids and never through another site', async () => {
    const { id: siteId } = await create(ana(), 'ana-site');
    const { id: otherSite } = await create(bia(), 'bia-site');
    const { id } = await startSubscriber(scope(), siteId, visitor);
    const link = { customerId: 'cus_000001', subscriptionId: 'sub_abc123' };
    expect(await linkAsaasSubscription(scope(), otherSite, id, link)).toBe(false);
    expect(await linkAsaasSubscription(scope(), siteId, id, link)).toBe(true);
    expect(await linkAsaasSubscription(scope(), siteId, id, link)).toBe(true);
    const other = { customerId: 'cus_000002', subscriptionId: 'sub_zzz999' };
    expect(await linkAsaasSubscription(scope(), siteId, id, other)).toBe(false);
    expect((await readSubscriber(scope(), siteId, id))?.asaasSubscriptionId).toBe('sub_abc123');
    expect(await readSubscriber(scope(), otherSite, id)).toBeUndefined();
  });

  it('replaces an unlinked attempt only after 24 hours', async () => {
    const { id: siteId } = await create(ana(), 'ana-site');
    const stuck = await startSubscriber(scope(), siteId, visitor);
    clock.now += DAY - 1;
    await expect(startSubscriber(scope(), siteId, visitor)).rejects.toMatchObject({
      code: 'CONFLICT',
    });
    clock.now += 1;
    const fresh = await startSubscriber(scope(), siteId, visitor);
    expect(await readSubscriber(scope(), siteId, stuck.id)).toBeUndefined();
    expect(await readSubscriber(scope(), siteId, fresh.id)).toMatchObject({ status: 'pending' });
  });

  it('never expires a linked subscriber', async () => {
    const { id: siteId } = await create(ana(), 'ana-site');
    await linked(siteId);
    clock.now += 30 * DAY;
    await expect(startSubscriber(scope(), siteId, visitor)).rejects.toMatchObject({
      code: 'CONFLICT',
    });
  });

  it('drops only a subscriber that was never linked', async () => {
    const { id: siteId } = await create(ana(), 'ana-site');
    const id = await linked(siteId);
    await dropUnlinkedSubscriber(scope(), siteId, id);
    expect(await statusOf(siteId, id)).toBe('pending');
    const loose = await startSubscriber(scope(), siteId, { ...visitor, email: 'c@example.test' });
    await dropUnlinkedSubscriber(scope(), siteId, loose.id);
    expect(await readSubscriber(scope(), siteId, loose.id)).toBeUndefined();
  });
});

describe('charge events', () => {
  it('records a charge and activates the subscriber when it is paid', async () => {
    const { id: siteId } = await create(ana(), 'ana-site');
    const id = await linked(siteId);
    await applyChargeEvent(scope(), siteId, charge('pending', T));
    expect(await statusOf(siteId, id)).toBe('pending');
    await applyChargeEvent(scope(), siteId, charge('paid', T + 1000));
    expect(await statusOf(siteId, id)).toBe('active');
    expect(await readCharges(scope(), siteId, id)).toEqual([
      { paymentId: 'pay_1', status: 'paid', amountMinor: 4990, dueDate: '2026-02-01' },
    ]);
  });

  it('has the effect once when the same event arrives twice', async () => {
    const { id: siteId } = await create(ana(), 'ana-site');
    const id = await linked(siteId);
    const first = await applyChargeEvent(scope(), siteId, charge('paid'));
    const again = await applyChargeEvent(scope(), siteId, charge('paid'));
    expect(first).toEqual({ charge: true, subscriber: true });
    expect(again).toEqual({ charge: false, subscriber: false });
    expect(await readCharges(scope(), siteId, id)).toHaveLength(1);
  });

  it('ignores an overdue event that arrives after the payment', async () => {
    const { id: siteId } = await create(ana(), 'ana-site');
    const id = await linked(siteId);
    await applyChargeEvent(scope(), siteId, charge('paid', T + 5000));
    await applyChargeEvent(scope(), siteId, charge('overdue', T));
    expect(await statusOf(siteId, id)).toBe('active');
    expect((await readCharges(scope(), siteId, id))[0]?.status).toBe('paid');
  });

  it('does not reactivate on a repeated payment while another charge is overdue', async () => {
    const { id: siteId } = await create(ana(), 'ana-site');
    const id = await linked(siteId);
    await applyChargeEvent(scope(), siteId, charge('paid', T));
    await applyChargeEvent(scope(), siteId, { ...charge('overdue', T + 5000), paymentId: 'pay_2' });
    expect(await statusOf(siteId, id)).toBe('past_due');
    const late = await applyChargeEvent(scope(), siteId, charge('paid', T + 9000));
    expect(late).toEqual({ charge: false, subscriber: false });
    expect(await statusOf(siteId, id)).toBe('past_due');
  });

  it('keeps the newest subscriber state when an older charge is paid late', async () => {
    const { id: siteId } = await create(ana(), 'ana-site');
    const id = await linked(siteId);
    await applyChargeEvent(scope(), siteId, { ...charge('overdue', T + 9000), paymentId: 'pay_2' });
    await applyChargeEvent(scope(), siteId, charge('paid', T));
    expect(await statusOf(siteId, id)).toBe('past_due');
    await applyChargeEvent(scope(), siteId, { ...charge('paid', T + 10_000), paymentId: 'pay_2' });
    expect(await statusOf(siteId, id)).toBe('active');
  });

  it('moves the trial to past due when the first charge is overdue', async () => {
    const { id: siteId } = await create(ana(), 'ana-site');
    const { id } = await startSubscriber(scope(), siteId, { ...visitor, trialDays: 7 });
    await linkAsaasSubscription(scope(), siteId, id, {
      customerId: 'cus_000001',
      subscriptionId: 'sub_abc123',
    });
    await applyChargeEvent(scope(), siteId, charge('overdue'));
    expect(await statusOf(siteId, id)).toBe('past_due');
  });

  it('allows a refund only after payment and never reopens a refunded charge', async () => {
    const { id: siteId } = await create(ana(), 'ana-site');
    const id = await linked(siteId);
    await applyChargeEvent(scope(), siteId, charge('refunded'));
    expect((await readCharges(scope(), siteId, id))[0]?.status).toBe('refunded');
    await applyChargeEvent(scope(), siteId, charge('paid', T + 1000));
    expect((await readCharges(scope(), siteId, id))[0]?.status).toBe('refunded');
    expect(await statusOf(siteId, id)).toBe('pending');
  });

  it('never touches another site, even with the same Asaas ids', async () => {
    const { id: siteId } = await create(ana(), 'ana-site');
    const { id: otherSite } = await create(bia(), 'bia-site');
    const id = await linked(siteId);
    const result = await applyChargeEvent(scope(), otherSite, charge('paid'));
    expect(result).toEqual({ charge: false, subscriber: false });
    expect(await statusOf(siteId, id)).toBe('pending');
    expect(
      await applyCancelEvent(scope(), otherSite, { subscriptionId: 'sub_abc123', at: T }),
    ).toBe(false);
    expect(await statusOf(siteId, id)).toBe('pending');
  });

  it('ignores a charge of a subscription it does not know', async () => {
    const { id: siteId } = await create(ana(), 'ana-site');
    await linked(siteId);
    await applyChargeEvent(scope(), siteId, { ...charge('paid'), subscriptionId: 'sub_other' });
    const rows = await DB.prepare('select count(*) as total from charges').first<{
      total: number;
    }>();
    expect(rows?.total).toBe(0);
  });

  it('refuses malformed events', async () => {
    const { id: siteId } = await create(ana(), 'ana-site');
    await expect(
      applyChargeEvent(scope(), siteId, { ...charge('paid'), status: 'chargeback' as 'paid' }),
    ).rejects.toBeInstanceOf(ZodError);
    await expect(
      applyChargeEvent(scope(), siteId, { ...charge('paid'), dueDate: '2026-13-40' }),
    ).rejects.toBeInstanceOf(ZodError);
    await expect(
      applyChargeEvent(scope(), siteId, { ...charge('paid'), subscriptionId: 'x' }),
    ).rejects.toBeInstanceOf(ZodError);
  });
});

describe('cancel events', () => {
  it('cancels once, keeps it final and lets no later event revive it', async () => {
    const { id: siteId } = await create(ana(), 'ana-site');
    const id = await linked(siteId);
    expect(await applyCancelEvent(scope(), siteId, { subscriptionId: 'sub_abc123', at: T })).toBe(
      true,
    );
    expect(await applyCancelEvent(scope(), siteId, { subscriptionId: 'sub_abc123', at: T })).toBe(
      false,
    );
    await applyChargeEvent(scope(), siteId, charge('paid', T + 1000));
    expect(await statusOf(siteId, id)).toBe('canceled');
  });

  it('is removed with the site', async () => {
    const { id: siteId } = await create(ana(), 'ana-site');
    await linked(siteId);
    await applyChargeEvent(scope(), siteId, charge('paid'));
    await DB.prepare('delete from sites where id = ?').bind(siteId).run();
    const rows = await DB.prepare(
      'select (select count(*) from subscribers) + (select count(*) from charges) as total',
    ).first<{ total: number }>();
    expect(rows?.total).toBe(0);
  });
});
