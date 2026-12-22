import { asaasWebhookToken } from '@marea/apps-kit';
import { encryptSecret } from '@marea/crypto';
import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { assertCpuBudget } from '@marea/worker-kit/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { subscribe } from '../app/plans/subscribe.ts';
import { receiveAsaasEvent } from '../app/plans/webhook.ts';
import worker from '../workers/app.ts';
import { parseEnv } from '../workers/env.ts';

const test = env as unknown as {
  DB: D1Database;
  BUCKET: R2Bucket;
  __TEST_MIGRATIONS: Parameters<typeof applyD1Migrations>[1];
};

const SITE = '01890000-0000-7000-8000-000000000001';
const OTHER = '01890000-0000-7000-8000-000000000002';
const MASTER = `${'A'.repeat(43)}=`;
const WEBHOOK_SECRET = 'w'.repeat(40);
const NOW = Date.UTC(2026, 1, 1, 12);
const ORIGIN = 'https://loja.plovatto.dev';

const siteJson = (trial: unknown = { on: false }) =>
  JSON.stringify({
    apps: {
      plans: {
        enabled: true,
        config: {
          sectionId: 'pricing0001',
          billing: { cycle: 'mensal', annualDiscount: 0 },
          trial,
          rules: { reminder: true, selfCancel: true, planChange: true },
        },
      },
    },
    sections: [
      {
        id: 'pricing0001',
        type: 'pricing',
        items: [
          {
            id: 'basic00001',
            name: 'Basic',
            price: { type: 'amount', amount_minor: 4990, currency: 'BRL' },
            period: 'month',
          },
        ],
      },
    ],
  });

const deps = (fetcher: typeof fetch, patch: Record<string, unknown> = {}) => ({
  env: parseEnv({
    ...env,
    MASTER_ENCRYPTION_KEY: MASTER,
    ASAAS_WEBHOOK_TOKEN: WEBHOOK_SECRET,
    TURNSTILE_SECRET_KEY: 'turnstile-secret',
    ...patch,
  }),
  now: () => NOW,
  fetcher,
});

const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

function fakeServices(options: { human?: boolean; asaasStatus?: number } = {}) {
  return vi.fn<typeof fetch>((input) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (url.hostname === 'challenges.cloudflare.com')
      return reply({ success: options.human ?? true });
    if (options.asaasStatus) return reply({ errors: [] }, options.asaasStatus);
    if (url.pathname === '/v3/customers') return reply({ id: 'cus_000005401844' });
    return reply({ id: 'sub_VXJBYgP2u0eO', status: 'ACTIVE' });
  });
}

const visitor = {
  planId: 'basic00001',
  cycle: 'month',
  name: 'Ana',
  email: 'ana@example.test',
  document: '12345678901',
  turnstile: 'token',
};

const subscribeRequest = (body: unknown = visitor, headers: Record<string, string> = {}) =>
  new Request(`${ORIGIN}/_apps/plans/subscribe`, {
    method: 'POST',
    headers: {
      origin: ORIGIN,
      'content-type': 'application/json',
      'cf-connecting-ip': '203.0.113.9',
      ...headers,
    },
    body: JSON.stringify(body),
  });

const count = async (table: string) =>
  (await test.DB.prepare(`select count(*) as total from ${table}`).first<{ total: number }>())
    ?.total;

const statusOf = async () =>
  (await test.DB.prepare('select status from subscribers').first<{ status: string }>())?.status;

beforeEach(async () => {
  await applyD1Migrations(test.DB, test.__TEST_MIGRATIONS);
  await test.DB.batch(
    ['charges', 'subscribers', 'app_secrets', 'auth_limits', 'sites', 'user'].map((table) =>
      test.DB.prepare(`delete from ${table}`),
    ),
  );
  await test.DB.batch([
    test.DB.prepare(
      "insert into user (id, name, email, created_at, updated_at) values ('ana', 'ana', 'ana@example.test', 0, 0)",
    ),
    ...[SITE, OTHER].map((id, index) =>
      test.DB.prepare(
        "insert into sites (id, owner_user_id, slug, name, status, created_at) values (?, 'ana', ?, 'Loja', 'published', 0)",
      ).bind(id, `loja${String(index)}`),
    ),
  ]);
  const ciphertext = await encryptSecret(MASTER, 'k'.repeat(30), `app-secret:${SITE}:plans`);
  await test.DB.prepare(
    "insert into app_secrets (site_id, app_id, environment, ciphertext, last4, created_at, updated_at) values (?, 'plans', 'sandbox', ?, 'kkkk', 0, 0)",
  )
    .bind(SITE, ciphertext)
    .run();
  await test.BUCKET.put(`sites/${SITE}/published.json`, siteJson());
});

describe('subscribe', () => {
  it('creates the subscriber and the Asaas subscription', async () => {
    const fetcher = fakeServices();
    const response = await subscribe(subscribeRequest(), SITE, deps(fetcher));
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ ok: true, status: 'pending' });
    const row = await test.DB.prepare(
      'select status, amount_minor, asaas_subscription_id from subscribers',
    ).first();
    expect(row).toEqual({
      status: 'pending',
      amount_minor: 4990,
      asaas_subscription_id: 'sub_VXJBYgP2u0eO',
    });
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it('starts a trial when the app has one', async () => {
    await test.BUCKET.put(
      `sites/${SITE}/published.json`,
      siteJson({ on: true, days: 7, askCard: false }),
    );
    const response = await subscribe(subscribeRequest(), SITE, deps(fakeServices()));
    expect(await response.json()).toEqual({ ok: true, status: 'trial' });
  });

  it.each([
    [
      'another origin',
      subscribeRequest(visitor, { origin: 'https://evil.test' }),
      403,
      'request.forbidden',
    ],
    ['an invalid body', subscribeRequest({ ...visitor, document: '123' }), 400, 'request.invalid'],
    [
      'a huge body',
      subscribeRequest({ ...visitor, name: 'a'.repeat(5000) }),
      413,
      'request.invalid',
    ],
  ])('refuses %s before any call', async (_label, request, status, error) => {
    const fetcher = fakeServices();
    const response = await subscribe(request, SITE, deps(fetcher));
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('answers NOT_FOUND for an unknown site', async () => {
    const response = await subscribe(subscribeRequest(), undefined, deps(fakeServices()));
    expect(response.status).toBe(404);
  });

  it('refuses a failed Turnstile check without spending the limits', async () => {
    const response = await subscribe(
      subscribeRequest(),
      SITE,
      deps(fakeServices({ human: false })),
    );
    expect(await response.json()).toEqual({ error: 'captcha.failed' });
    expect(await count('auth_limits')).toBe(0);
  });

  it('allows 10 tries an hour per IP', async () => {
    const fetcher = fakeServices({ asaasStatus: 500 });
    for (let attempt = 0; attempt < 10; attempt += 1) {
      expect((await subscribe(subscribeRequest(), SITE, deps(fetcher))).status).toBe(502);
    }
    const response = await subscribe(subscribeRequest(), SITE, deps(fetcher));
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: 'request.rate_limited' });
  });

  it.each([
    ['without an Asaas account', OTHER],
    ['when the plan does not fit', SITE],
  ])('is unavailable %s', async (_label, siteId) => {
    await test.BUCKET.put(`sites/${OTHER}/published.json`, siteJson());
    if (siteId === SITE) {
      await test.BUCKET.put(
        `sites/${SITE}/published.json`,
        siteJson().replace('"mensal"', '"anual"'),
      );
    }
    const response = await subscribe(subscribeRequest(), siteId, deps(fakeServices()));
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'subscribe.unavailable' });
    expect(await count('subscribers')).toBe(0);
  });

  it('is unavailable while the secrets are missing', async () => {
    const response = await subscribe(
      subscribeRequest(),
      SITE,
      deps(fakeServices(), { MASTER_ENCRYPTION_KEY: undefined }),
    );
    expect(response.status).toBe(503);
  });

  it('refuses a second open subscription with the same e-mail', async () => {
    await subscribe(subscribeRequest(), SITE, deps(fakeServices()));
    const response = await subscribe(subscribeRequest(), SITE, deps(fakeServices()));
    expect(await response.json()).toEqual({ error: 'subscribe.duplicate' });
    expect(await count('subscribers')).toBe(1);
  });

  it('keeps nothing when Asaas refuses the details', async () => {
    const response = await subscribe(
      subscribeRequest(),
      SITE,
      deps(fakeServices({ asaasStatus: 400 })),
    );
    expect(await response.json()).toEqual({ error: 'subscribe.rejected' });
    expect(await count('subscribers')).toBe(0);
  });
});

const event = (body: Record<string, unknown>) => ({
  id: 'evt_1',
  dateCreated: '2026-02-01 10:00:00',
  ...body,
});

const paid = event({
  event: 'PAYMENT_RECEIVED',
  payment: { id: 'pay_1', subscription: 'sub_VXJBYgP2u0eO', value: 49.9, dueDate: '2026-02-01' },
});

async function webhook(siteId: string, body: unknown, token?: string) {
  const header = token ?? (await asaasWebhookToken(WEBHOOK_SECRET, siteId));
  return receiveAsaasEvent(
    new Request(`https://loja.plovatto.dev/_apps/plans/webhook/${siteId}`, {
      method: 'POST',
      headers: { 'asaas-access-token': header, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
    siteId,
    deps(fakeServices()),
  );
}

describe('Asaas webhook', () => {
  beforeEach(async () => {
    await subscribe(subscribeRequest(), SITE, deps(fakeServices()));
  });

  it('applies a paid charge once, however often it arrives', async () => {
    expect((await webhook(SITE, paid)).status).toBe(200);
    expect((await webhook(SITE, paid)).status).toBe(200);
    expect(await statusOf()).toBe('active');
    expect(await count('charges')).toBe(1);
  });

  it('keeps the payment when an older overdue event arrives later', async () => {
    await webhook(SITE, paid);
    await webhook(SITE, { ...paid, event: 'PAYMENT_OVERDUE', dateCreated: '2026-02-01 09:00:00' });
    expect(await statusOf()).toBe('active');
  });

  it('cancels on SUBSCRIPTION_DELETED', async () => {
    await webhook(
      SITE,
      event({ event: 'SUBSCRIPTION_DELETED', subscription: { id: 'sub_VXJBYgP2u0eO' } }),
    );
    expect(await statusOf()).toBe('canceled');
  });

  it('refuses a wrong token and the token of another site', async () => {
    expect((await webhook(SITE, paid, 'x'.repeat(64))).status).toBe(401);
    expect((await webhook(SITE, paid, await asaasWebhookToken(WEBHOOK_SECRET, OTHER))).status).toBe(
      401,
    );
    expect(await statusOf()).toBe('pending');
  });

  it('changes nothing for a subscription of another site', async () => {
    expect((await webhook(OTHER, paid)).status).toBe(200);
    expect(await statusOf()).toBe('pending');
  });

  it('answers 200 to events it does not handle and 400 to a malformed one', async () => {
    expect((await webhook(SITE, event({ event: 'PAYMENT_CHECKOUT_VIEWED' }))).status).toBe(200);
    expect((await webhook(SITE, { event: 'PAYMENT_RECEIVED' })).status).toBe(400);
  });

  it('refuses an id that is not a site id', async () => {
    expect((await webhook('nope', paid)).status).toBe(404);
  });

  it('is routed and unavailable while the token secret is missing', async () => {
    const response = await worker.fetch(
      new Request(`https://loja.plovatto.dev/_apps/plans/webhook/${SITE}`, {
        method: 'POST',
        body: JSON.stringify(paid),
      }),
    );
    expect(response.status).toBe(503);
  });

  it('stays within the CPU budget', async () => {
    await expect(assertCpuBudget(() => webhook(SITE, paid))).resolves.toBeUndefined();
  });
});
