import { describe, expect, it } from 'vitest';
import {
  applyChargeEvent,
  changeSubscriberPlan,
  hasLiveSubscribers,
  linkAsaasSubscription,
  listOverdueChargesOf,
  listPanelCharges,
  listPanelSubscribers,
  moveOpenChargeDueDates,
  openSiteScope,
  readPanelCharge,
  readPanelHome,
  readPanelPerson,
  readPanelSubscriber,
  startSubscriber,
} from '../src/index.ts';
import { ana, bia, clock, countingDatabase, create, DB, useDatabase } from './setup.ts';

useDatabase();

const scope = () => openSiteScope({ d1: DB, now: () => clock.now });

const T = Date.UTC(2026, 1, 1, 12);

const visitor = {
  planId: 'plan-pro',
  cycle: 'month' as const,
  amountMinor: 4990,
  name: 'Ana Souza',
  trialDays: 0,
};

async function subscriber(siteId: string, email: string, subscriptionId: string | null) {
  const { id } = await startSubscriber(scope(), siteId, { ...visitor, email });
  if (subscriptionId) {
    await linkAsaasSubscription(scope(), siteId, id, { customerId: 'cus_000001', subscriptionId });
  }
  return id;
}

const charge = (
  subscriptionId: string,
  paymentId: string,
  status: 'paid' | 'overdue' | 'pending',
) =>
  applyChargeEvent(scope(), siteId(), {
    paymentId,
    subscriptionId,
    status,
    amountMinor: 4990,
    dueDate: '2026-02-01',
    at: T,
  });

let current = '';
const siteId = () => current;

describe('panel reads', () => {
  it('counts people by status and monthly revenue, leaving unlinked attempts out', async () => {
    current = (await create(ana(), 'ana-site')).id;
    const first = await subscriber(current, 'a@example.test', 'sub_a00001');
    await charge('sub_a00001', 'pay_1', 'paid');
    await subscriber(current, 'b@example.test', 'sub_b00001');
    await charge('sub_b00001', 'pay_2', 'overdue');
    await subscriber(current, 'c@example.test', null);
    await DB.prepare("update subscribers set cycle = 'year', amount_minor = 12000 where id = ?")
      .bind(first)
      .run();

    const home = await readPanelHome(scope(), current);

    expect(home.byStatus).toEqual({ active: 1, past_due: 1 });
    expect(home.monthlyMinor).toBe(1000 + 4990);
    expect(home.overdueCharges).toBe(1);
    expect(home.pendingCharges).toBe(0);
    expect(await listPanelSubscribers(scope(), current)).toHaveLength(2);
  });

  it('never counts the subscribers and charges of another site in the home numbers', async () => {
    const mine = (await create(ana(), 'ana-site')).id;
    const theirs = (await create(bia(), 'bia-site')).id;
    await subscriber(mine, 'a@example.test', 'sub_a00001');
    current = mine;
    await charge('sub_a00001', 'pay_1', 'paid');
    await subscriber(theirs, 'b@example.test', 'sub_b00001');
    await subscriber(theirs, 'c@example.test', 'sub_c00001');
    current = theirs;
    await charge('sub_b00001', 'pay_2', 'overdue');
    await charge('sub_c00001', 'pay_3', 'pending');

    expect(await readPanelHome(scope(), mine)).toEqual({
      byStatus: { active: 1 },
      monthlyMinor: 4990,
      overdueCharges: 0,
      pendingCharges: 0,
    });
    expect((await readPanelHome(scope(), theirs)).overdueCharges).toBe(1);
  });

  it('tells whether a site still has a linked subscriber that is not canceled', async () => {
    const mine = (await create(ana(), 'ana-site')).id;
    const theirs = (await create(bia(), 'bia-site')).id;
    expect(await hasLiveSubscribers(scope(), mine)).toBe(false);

    await subscriber(mine, 'a@example.test', null);
    expect(await hasLiveSubscribers(scope(), mine)).toBe(false);

    const linkedId = await subscriber(mine, 'b@example.test', 'sub_b00001');
    expect(await hasLiveSubscribers(scope(), mine)).toBe(true);
    expect(await hasLiveSubscribers(scope(), theirs)).toBe(false);

    await DB.prepare("update subscribers set status = 'canceled' where id = ?")
      .bind(linkedId)
      .run();
    expect(await hasLiveSubscribers(scope(), mine)).toBe(false);
  });

  it('reads the home numbers of a site with one query', async () => {
    current = (await create(ana(), 'ana-site')).id;
    await subscriber(current, 'a@example.test', 'sub_a00001');
    await charge('sub_a00001', 'pay_1', 'overdue');
    const queries: string[] = [];
    const counted = countingDatabase(queries);

    const home = await readPanelHome(openSiteScope({ d1: counted, now: () => clock.now }), current);

    expect(queries).toHaveLength(1);
    expect(home).toMatchObject({ byStatus: { past_due: 1 }, overdueCharges: 1, pendingCharges: 0 });
  });

  it('counts the home numbers of an empty site as zero', async () => {
    current = (await create(ana(), 'ana-site')).id;

    expect(await readPanelHome(scope(), current)).toEqual({
      byStatus: {},
      monthlyMinor: 0,
      overdueCharges: 0,
      pendingCharges: 0,
    });
  });

  it('lists charges with the person and the open due date of each subscriber', async () => {
    current = (await create(ana(), 'ana-site')).id;
    await subscriber(current, 'a@example.test', 'sub_a00001');
    await charge('sub_a00001', 'pay_1', 'pending');

    const [one] = await listPanelSubscribers(scope(), current);
    const [row] = await listPanelCharges(scope(), current);

    expect(one?.openDueDate).toBe('2026-02-01');
    expect(row).toMatchObject({ paymentId: 'pay_1', name: 'Ana Souza', email: 'a@example.test' });
  });

  it('never shows or touches another site', async () => {
    const mine = (await create(ana(), 'ana-site')).id;
    const theirs = (await create(bia(), 'bia-site')).id;
    const id = await subscriber(mine, 'a@example.test', 'sub_a00001');
    current = mine;
    await charge('sub_a00001', 'pay_1', 'paid');

    expect(await readPanelSubscriber(scope(), theirs, id)).toBeUndefined();
    expect(await readPanelCharge(scope(), theirs, 'pay_1')).toBeUndefined();
    expect(await listPanelSubscribers(scope(), theirs)).toEqual([]);
    expect(
      await changeSubscriberPlan(scope(), theirs, id, {
        planId: 'x',
        cycle: 'year',
        amountMinor: 100,
      }),
    ).toBe(false);
    await moveOpenChargeDueDates(scope(), theirs, { subscriberId: id }, '2030-01-01');
    expect((await readPanelCharge(scope(), mine, 'pay_1'))?.dueDate).toBe('2026-02-01');
  });
});

describe('panel writes', () => {
  it('changes the plan of an open subscriber only, validating the values', async () => {
    current = (await create(ana(), 'ana-site')).id;
    const id = await subscriber(current, 'a@example.test', 'sub_a00001');
    const plan = { planId: 'plan-max', cycle: 'year' as const, amountMinor: 9900 };

    expect(await changeSubscriberPlan(scope(), current, id, plan)).toBe(true);
    expect(await readPanelSubscriber(scope(), current, id)).toMatchObject(plan);
    await expect(
      changeSubscriberPlan(scope(), current, id, { ...plan, amountMinor: 0 }),
    ).rejects.toThrow();
    await DB.prepare("update subscribers set status = 'canceled'").run();
    expect(await changeSubscriberPlan(scope(), current, id, { ...plan, planId: 'plan-x' })).toBe(
      false,
    );
  });

  it('moves only open charges to the new due date', async () => {
    current = (await create(ana(), 'ana-site')).id;
    const id = await subscriber(current, 'a@example.test', 'sub_a00001');
    await charge('sub_a00001', 'pay_1', 'pending');
    await charge('sub_a00001', 'pay_2', 'paid');

    await moveOpenChargeDueDates(scope(), current, { subscriberId: id }, '2026-03-05');

    expect((await readPanelCharge(scope(), current, 'pay_1'))?.dueDate).toBe('2026-03-05');
    expect((await readPanelCharge(scope(), current, 'pay_2'))?.dueDate).toBe('2026-02-01');
    await expect(
      moveOpenChargeDueDates(scope(), current, { paymentId: 'pay_1' }, 'soon'),
    ).rejects.toThrow();
  });
});

describe('panel person reads for the assistant', () => {
  it('reads one linked person with the open due date, and not an unlinked attempt', async () => {
    current = (await create(ana(), 'ana-site')).id;
    const linked = await subscriber(current, 'a@example.test', 'sub_a00001');
    const unlinked = await subscriber(current, 'b@example.test', null);
    await charge('sub_a00001', 'pay_1', 'overdue');

    expect(await readPanelPerson(scope(), current, linked)).toMatchObject({
      id: linked,
      email: 'a@example.test',
      openDueDate: '2026-02-01',
    });
    expect(await readPanelPerson(scope(), current, unlinked)).toBeUndefined();
  });

  it('returns nothing for a person of another site', async () => {
    const mine = (await create(ana(), 'ana-site')).id;
    const theirs = (await create(bia(), 'bia-site')).id;
    const other = await subscriber(theirs, 'b@example.test', 'sub_b00001');

    expect(await readPanelPerson(scope(), mine, other)).toBeUndefined();
    expect(await readPanelPerson(scope(), theirs, other)).toMatchObject({ id: other });
  });

  it('limits the people list when asked and keeps the default otherwise', async () => {
    current = (await create(ana(), 'ana-site')).id;
    await subscriber(current, 'a@example.test', 'sub_a00001');
    await subscriber(current, 'b@example.test', 'sub_b00001');
    await subscriber(current, 'c@example.test', 'sub_c00001');

    expect(await listPanelSubscribers(scope(), current, 2)).toHaveLength(2);
    expect(await listPanelSubscribers(scope(), current)).toHaveLength(3);
  });

  it('lists only the overdue charges of that person on that site, at most two', async () => {
    const mine = (await create(ana(), 'ana-site')).id;
    const theirs = (await create(bia(), 'bia-site')).id;
    const first = await subscriber(mine, 'a@example.test', 'sub_a00001');
    const second = await subscriber(mine, 'b@example.test', 'sub_b00001');
    const stranger = await subscriber(theirs, 'c@example.test', 'sub_c00001');
    current = mine;
    await charge('sub_a00001', 'pay_1', 'overdue');
    await charge('sub_b00001', 'pay_2', 'paid');
    current = theirs;
    await charge('sub_c00001', 'pay_3', 'overdue');
    current = mine;

    expect(await listOverdueChargesOf(scope(), mine, first)).toEqual([
      { paymentId: 'pay_1', amountMinor: 4990, dueDate: '2026-02-01' },
    ]);
    expect(await listOverdueChargesOf(scope(), mine, second)).toEqual([]);
    expect(await listOverdueChargesOf(scope(), mine, stranger)).toEqual([]);
    await charge('sub_a00001', 'pay_4', 'overdue');
    await charge('sub_a00001', 'pay_5', 'overdue');
    expect(await listOverdueChargesOf(scope(), mine, first)).toHaveLength(2);
  });
});
