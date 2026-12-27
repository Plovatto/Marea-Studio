import { addDays, addMonths, firstDueDate } from '@marea/apps-kit';
import { publishedKey } from '@marea/schema';
import { env } from 'cloudflare:workers';
import { describe, expect, it, vi } from 'vitest';
import { BASIC, PRO, siteJson } from './plans-site.ts';
import {
  addMember,
  createOtherSiteMember,
  createOwnedSite as owner,
  DB,
  get,
  outside,
  post,
  seedSubscriber as seed,
  signInByCode,
  SUBSCRIBER,
  withApp,
} from './setup.ts';

withApp();

const BUCKET = (env as unknown as { BUCKET: R2Bucket }).BUCKET;
const KEY = `asaas_${'a'.repeat(30)}Z9x2`;
const FAR = addDays(firstDueDate(Date.now(), 0), 10);

const planSite = siteJson({ on: false }, [BASIC, PRO]);

const seedCharge = (siteId: string, payment: string, status: string, subscriber = SUBSCRIBER) =>
  DB.prepare(
    `insert into charges (site_id, asaas_payment_id, subscriber_id, status, amount_minor, due_date,
      event_at, created_at, updated_at) values (?, ?, ?, ?, 4990, ?, 0, 1, 1)`,
  )
    .bind(siteId, payment, subscriber, status, FAR)
    .run();

async function setup() {
  const { cookie, id } = await owner();
  await post(`/editar/${id}/asaas`, { apiKey: KEY, environment: 'sandbox' }, { cookie });
  await get(`/editar/${id}/equipe`, cookie);
  await BUCKET.put(publishedKey(id), planSite);
  outside.asaasCalls.length = 0;
  return { cookie, id };
}

const act = (cookie: string, siteId: string, fields: Record<string, string>) =>
  post(`/admin/${siteId}/acao`, { back: 'assinantes', ...fields }, { cookie });

const rows = <T>(query: string) =>
  DB.prepare(query)
    .all<T>()
    .then((result) => result.results);

const where = (response: Response) => response.headers.get('location') ?? '';

describe('plans admin panel', () => {
  it('shows the numbers to team members but lets only the owner and finance act', async () => {
    const { cookie, id } = await setup();
    await seed(id);
    await seedCharge(id, 'pay_1', 'overdue');
    const team = await addMember(id, cookie, 'equipe', 'eq@example.com');

    const home = await (await get(`/admin/${id}`, team)).text();
    const list = await (await get(`/admin/${id}/assinantes`, team)).text();
    const charges = await (await get(`/admin/${id}/cobrancas`, team)).text();

    expect(home).toContain('R$');
    expect(list).toContain('Caio');
    expect(`${list}${charges}`).not.toContain('/acao');
    const denied = await act(team, id, {
      action: 'free_month',
      subscriberId: SUBSCRIBER,
      from: FAR,
    });
    expect(where(denied)).toContain('erro=request.forbidden');
    expect(outside.asaasCalls).toEqual([]);
  });

  it('asks owner and finance for a recent sign-in on every money action and changes nothing', async () => {
    const { cookie, id } = await setup();
    await seed(id);
    await seedCharge(id, 'pay_1', 'paid');
    await seedCharge(id, 'pay_2', 'overdue');
    const finance = await addMember(id, cookie, 'financeiro', 'fin@example.com');
    const chargesBefore = await rows('select asaas_payment_id, status, due_date from charges');
    const subscribersBefore = await rows('select status, plan_id, amount_minor from subscribers');
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 16 * 60_000);
    const actions = [
      { action: 'extra_days', subscriberId: SUBSCRIBER, from: FAR, days: '7' },
      { action: 'free_month', subscriberId: SUBSCRIBER, from: FAR },
      { action: 'change_plan', subscriberId: SUBSCRIBER, choice: 'pro0000001|month' },
      { action: 'cancel', subscriberId: SUBSCRIBER, confirm: 'yes' },
      { action: 'charge_again', paymentId: 'pay_2' },
      { action: 'refund', paymentId: 'pay_1', confirm: 'yes' },
    ];

    for (const who of [cookie, finance]) {
      for (const fields of actions) {
        const response = await act(who, id, fields);
        expect(response.headers.get('location'), fields.action).toBe('/entrar?reauth=1');
        expect(response.headers.get('x-remix-reload-document')).toBe('true');
        expect(response.headers.get('set-cookie')).toContain(
          `__Host-marea.next=/admin/${id}/assinantes;`,
        );
      }
    }
    const remembered = `${cookie}; __Host-marea.next=/admin/${id}/assinantes`;
    expect((await get('/', remembered)).headers.get('location')).toBe(`/admin/${id}/assinantes`);

    expect(outside.asaasCalls).toEqual([]);
    expect(await rows('select asaas_payment_id, status, due_date from charges')).toEqual(
      chargesBefore,
    );
    expect(await rows('select status, plan_id, amount_minor from subscribers')).toEqual(
      subscribersBefore,
    );
  });

  it('shows the read-only note on the settings page only to roles that cannot act', async () => {
    const { cookie, id } = await setup();
    const finance = await addMember(id, cookie, 'financeiro', 'fin@example.com');
    const team = await addMember(id, cookie, 'equipe', 'eq@example.com');
    const note = 'only the owner and finance can take actions';

    const page = async (who: string) => (await get(`/admin/${id}/ajustes`, who)).text();

    expect(await page(cookie)).not.toContain(note);
    expect(await page(finance)).not.toContain(note);
    expect(await page(team)).toContain(note);
  });

  it('gives the forms and the action to finance members', async () => {
    const { cookie, id } = await setup();
    await seed(id);
    const finance = await addMember(id, cookie, 'financeiro', 'fin@example.com');

    const list = await (await get(`/admin/${id}/assinantes`, finance)).text();
    const done = await act(finance, id, {
      action: 'free_month',
      subscriberId: SUBSCRIBER,
      from: firstDueDate(Date.now(), 0),
    });

    expect(list).toContain(`/admin/${id}/acao`);
    expect(where(done)).toContain('feito=1');
  });

  it('answers not found to people outside the site and to ids of another site', async () => {
    const { id } = await setup();
    await seed(id);
    const stranger = await signInByCode('zed@example.com');
    const { other, intruder } = await createOtherSiteMember();
    await post(`/editar/${other.id}/asaas`, { apiKey: KEY, environment: 'sandbox' }, other);
    outside.asaasCalls.length = 0;

    expect((await get(`/admin/${id}/assinantes`, stranger)).status).toBe(404);
    expect(
      (await act(stranger, id, { action: 'cancel', subscriberId: SUBSCRIBER, confirm: 'yes' }))
        .status,
    ).toBe(404);
    expect((await get(`/admin/${id}/cobrancas`, intruder)).status).toBe(404);
    expect(
      (
        await act(intruder, other.id, {
          action: 'cancel',
          subscriberId: SUBSCRIBER,
          confirm: 'yes',
        })
      ).status,
    ).toBe(404);
    expect(outside.asaasCalls).toEqual([]);
  });

  it('cancels only with confirmation, once, and treats a subscription already gone as done', async () => {
    const { cookie, id } = await setup();
    await seed(id);
    const fields = { action: 'cancel', subscriberId: SUBSCRIBER };

    expect(where(await act(cookie, id, fields))).toContain('erro=request.invalid');
    expect(outside.asaasCalls).toEqual([]);
    expect(where(await act(cookie, id, { ...fields, confirm: 'yes' }))).toContain('feito=1');
    expect(outside.asaasCalls).toMatchObject([
      { method: 'DELETE', path: '/v3/subscriptions/sub_1' },
    ]);
    expect(await rows('select status from subscribers')).toEqual([{ status: 'canceled' }]);
    await act(cookie, id, { ...fields, confirm: 'yes' });
    expect(outside.asaasCalls).toHaveLength(1);

    await seed(id, 'active', '01890000-0000-7000-8000-0000000000a2', 'sub_2');
    outside.asaas = 'gone';
    const gone = {
      action: 'cancel',
      subscriberId: '01890000-0000-7000-8000-0000000000a2',
      confirm: 'yes',
    };
    expect(where(await act(cookie, id, gone))).toContain('feito=1');
    expect(
      await rows("select status from subscribers where asaas_subscription_id = 'sub_2'"),
    ).toEqual([{ status: 'canceled' }]);
  });

  it('refunds a paid charge once and refuses charges that were not paid', async () => {
    const { cookie, id } = await setup();
    await seed(id);
    await seedCharge(id, 'pay_1', 'paid');
    await seedCharge(id, 'pay_2', 'pending');
    const refund = (payment: string) =>
      post(
        `/admin/${id}/acao`,
        { back: 'cobrancas', action: 'refund', paymentId: payment, confirm: 'yes' },
        { cookie },
      );

    expect(where(await refund('pay_2'))).toContain('erro=panel.state_invalid');
    expect(where(await refund('pay_1'))).toContain('feito=1');
    await refund('pay_1');

    expect(outside.asaasCalls).toMatchObject([
      { method: 'POST', path: '/v3/payments/pay_1/refund' },
    ]);
    expect(await rows("select status from charges where asaas_payment_id = 'pay_1'")).toEqual([
      { status: 'refunded' },
    ]);
  });

  it('moves the due date once, answers a repeat as done and refuses a stale start date', async () => {
    const { cookie, id } = await setup();
    await seed(id);
    await seedCharge(id, 'pay_1', 'pending');
    const fields = { action: 'extra_days', subscriberId: SUBSCRIBER, from: FAR, days: '7' };

    const moved = addDays(FAR, 7);

    await act(cookie, id, fields);
    const again = await act(cookie, id, fields);
    const free = await act(cookie, id, {
      action: 'free_month',
      subscriberId: SUBSCRIBER,
      from: moved,
    });
    const stale = await act(cookie, id, fields);

    const bodies = outside.asaasCalls.map(
      (call) => JSON.parse(call.body) as Record<string, unknown>,
    );
    expect(bodies).toHaveLength(2);
    expect(bodies[0]).toEqual({ updatePendingPayments: true, nextDueDate: moved });
    expect(bodies[1]).toMatchObject({ nextDueDate: addMonths(moved, 1) });
    expect(outside.asaasCalls[0]).toMatchObject({ method: 'PUT', path: '/v3/subscriptions/sub_1' });
    expect(where(again)).toContain('feito=1');
    expect(where(free)).toContain('feito=1');
    expect(where(stale)).toContain('erro=panel.due_date_changed');
    expect(await rows('select due_date from charges')).toEqual([{ due_date: addMonths(moved, 1) }]);
    const range = await act(cookie, id, { ...fields, from: '2090-01-01' });
    expect(where(range)).toContain('erro=request.invalid');
  });

  it('changes the plan to the price of the published site and ignores a repeat', async () => {
    const { cookie, id } = await setup();
    await seed(id);
    const change = (choice: string) =>
      post(
        `/admin/${id}/acao`,
        { back: 'assinantes', action: 'change_plan', subscriberId: SUBSCRIBER, choice },
        { cookie },
      );

    expect(where(await change('pro0000001|month'))).toContain('feito=1');
    await change('pro0000001|month');
    expect(where(await change('ghost00000x|month'))).toContain('erro=subscribe.unavailable');

    expect(outside.asaasCalls).toHaveLength(1);
    expect(JSON.parse(outside.asaasCalls[0]?.body ?? '{}')).toEqual({
      updatePendingPayments: true,
      value: 99.9,
      cycle: 'MONTHLY',
    });
    expect(await rows('select plan_id, amount_minor from subscribers')).toEqual([
      { plan_id: 'pro0000001', amount_minor: 9990 },
    ]);
  });

  it('moves a subscriber to a plan of a pricing section the owner hid', async () => {
    const { cookie, id } = await setup();
    await seed(id);
    await BUCKET.put(publishedKey(id), siteJson({ on: false }, [BASIC, PRO], { hidden: true }));

    const response = await post(
      `/admin/${id}/acao`,
      {
        back: 'assinantes',
        action: 'change_plan',
        subscriberId: SUBSCRIBER,
        choice: 'pro0000001|month',
      },
      { cookie },
    );

    expect(where(response)).toContain('feito=1');
    expect(await rows('select plan_id from subscribers')).toEqual([{ plan_id: 'pro0000001' }]);
  });

  it('charges again only overdue charges, with a new due date', async () => {
    const { cookie, id } = await setup();
    await seed(id);
    await seedCharge(id, 'pay_1', 'overdue');
    await seedCharge(id, 'pay_2', 'paid');
    const again = (payment: string) =>
      post(
        `/admin/${id}/acao`,
        { back: 'cobrancas', action: 'charge_again', paymentId: payment },
        { cookie },
      );

    expect(where(await again('pay_2'))).toContain('erro=panel.state_invalid');
    expect(where(await again('pay_1'))).toContain('feito=1');

    const due = (
      await rows<{ due_date: string }>(
        "select due_date from charges where asaas_payment_id = 'pay_1'",
      )
    )[0]?.due_date;
    expect((due ?? '') >= firstDueDate(Date.now(), 0)).toBe(true);
    expect(outside.asaasCalls).toHaveLength(1);
    expect(outside.asaasCalls[0]).toMatchObject({ method: 'PUT', path: '/v3/payments/pay_1' });
  });

  it('keeps the data untouched and says so when Asaas is down', async () => {
    const { cookie, id } = await setup();
    await seed(id);
    outside.asaas = 'down';

    const response = await act(cookie, id, {
      action: 'cancel',
      subscriberId: SUBSCRIBER,
      confirm: 'yes',
    });

    expect(where(response)).toContain('erro=asaas.unavailable');
    expect(await rows('select status from subscribers')).toEqual([{ status: 'active' }]);
  });

  it('refuses actions when no Asaas account is connected', async () => {
    const { cookie, id } = await setup();
    await seed(id);
    await DB.prepare('delete from app_secrets').run();

    const response = await act(cookie, id, {
      action: 'cancel',
      subscriberId: SUBSCRIBER,
      confirm: 'yes',
    });

    expect(where(response)).toContain('erro=subscribe.unavailable');
    expect(outside.asaasCalls).toEqual([]);
  });
});
