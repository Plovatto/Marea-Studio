import { asaasWebhookToken } from '@marea/apps-kit';
import { encryptSecret } from '@marea/crypto';
import { env } from 'cloudflare:workers';
import { assertCpuBudget } from '@marea/worker-kit/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { receiveAsaasEvent } from '../app/apps/asaas-webhook.server.ts';
import { subscribe, type PlansEnv } from '../app/apps/subscribe.server.ts';
import worker from '../workers/app.ts';
import { BASIC, siteJson } from './plans-site.ts';
import { resetTables, warmUpApp } from './setup.ts';
import { SITE_ID } from './shared-kit.ts';

const test = env as unknown as {
  DB: D1Database;
  BUCKET: R2Bucket;
  SITE_HOSTS: KVNamespace;
};

const OTHER = '01890000-0000-7000-8000-000000000002';
const MASTER = `${'A'.repeat(43)}=`;
const WEBHOOK_SECRET = 'w'.repeat(40);
const NOW = Date.UTC(2026, 1, 1, 12);
const ORIGIN = 'https://loja0.plovatto.dev';

const deps = (
  fetcher: typeof fetch,
  patch: Partial<PlansEnv> = {},
  masterKey: string | null = MASTER,
) => ({
  env: {
    DB: test.DB,
    BUCKET: test.BUCKET,
    SITE_HOSTS: test.SITE_HOSTS,
    TURNSTILE_SECRET_KEY: 'turnstile-secret',
    BETTER_AUTH_URL: 'https://studio.test',
    ASAAS_WEBHOOK_TOKEN: WEBHOOK_SECRET,
    ...patch,
  },
  masterKey,
  now: () => NOW,
  allowLocalhost: false,
  fetcher,
});

const originOf = (index: number) => `https://loja${String(index)}.plovatto.dev`;

const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

interface Services {
  human?: boolean;
  asaasStatus?: number;
  servedOn?: string;
  action?: string;
  cdata?: string;
}

function fakeServices(options: Services = {}) {
  return vi.fn<typeof fetch>((input) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (url.hostname === 'challenges.cloudflare.com') {
      return reply({
        success: options.human ?? true,
        hostname: options.servedOn ?? 'studio.test',
        action: options.action ?? 'visitor-check',
        cdata: options.cdata ?? SITE_ID,
      });
    }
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
  document: '52998224725',
  turnstile: 'token',
};

const subscribeRequest = (
  body: unknown = visitor,
  headers: Record<string, string> = {},
  method = 'POST',
) =>
  new Request('https://studio.test/api/planos/assinar', {
    method,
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

warmUpApp();

beforeEach(async () => {
  await resetTables();
  await test.DB.batch([
    test.DB.prepare(
      "insert into user (id, name, email, created_at, updated_at) values ('ana', 'ana', 'ana@example.test', 0, 0)",
    ),
    ...[SITE_ID, OTHER].map((id, index) =>
      test.DB.prepare(
        "insert into sites (id, owner_user_id, slug, name, status, created_at) values (?, 'ana', ?, 'Loja', 'published', 0)",
      ).bind(id, `loja${String(index)}`),
    ),
  ]);
  const ciphertext = await encryptSecret(MASTER, 'k'.repeat(30), `app-secret:${SITE_ID}:plans`);
  await test.DB.prepare(
    "insert into app_secrets (site_id, app_id, environment, ciphertext, last4, created_at, updated_at) values (?, 'plans', 'sandbox', ?, 'kkkk', 0, 0)",
  )
    .bind(SITE_ID, ciphertext)
    .run();
  await test.BUCKET.put(`sites/${SITE_ID}/published.json`, siteJson());
  await test.SITE_HOSTS.put('host:loja0.plovatto.dev', SITE_ID);
  await test.SITE_HOSTS.put('host:loja1.plovatto.dev', OTHER);
});

describe('subscribe', () => {
  it('creates the subscriber and the Asaas subscription', async () => {
    const fetcher = fakeServices();
    const response = await subscribe(subscribeRequest(), deps(fetcher));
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
      `sites/${SITE_ID}/published.json`,
      siteJson({ on: true, days: 7, askCard: false }),
    );
    const response = await subscribe(subscribeRequest(), deps(fakeServices()));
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
    const response = await subscribe(request, deps(fetcher));
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each([
    ['an unknown site', 'https://nobody.plovatto.dev'],
    ['a page without TLS', ORIGIN.replace('https:', 'http:')],
    ['the studio itself', 'https://studio.test'],
    ['an address with a port', `${ORIGIN}:8443`],
    ['an address with a trailing dot', `${ORIGIN}.`],
    ['an address with user info', 'https://user@loja0.plovatto.dev'],
    ['an address in capitals', 'https://LOJA0.plovatto.dev'],
  ])('refuses %s as origin and sends no CORS grant', async (_label, origin) => {
    const response = await subscribe(subscribeRequest(visitor, { origin }), deps(fakeServices()));
    expect(response.status).toBe(403);
    expect(response.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('answers a preflight only for the published site that asked', async () => {
    const ask = (origin: string) =>
      subscribe(subscribeRequest(null, { origin }, 'OPTIONS'), deps(fakeServices()));
    const granted = await ask(ORIGIN);
    expect(granted.status).toBe(204);
    expect(granted.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(granted.headers.get('access-control-allow-methods')).toBe('POST, OPTIONS');
    expect(granted.headers.get('access-control-allow-headers')).toBe('content-type');
    expect(granted.headers.get('vary')).toBe('origin');
    const refused = await ask('https://evil.test');
    expect(refused.status).toBe(403);
    expect(refused.headers.get('access-control-allow-origin')).toBeNull();
    expect(await count('subscribers')).toBe(0);
  });

  it.each([
    ['the check answers with an error status', () => reply({ success: true }, 500)],
    ['the check cannot be reached', () => Promise.reject(new Error('offline'))],
    ['the check answers with something else', () => reply('odd')],
  ])('fails closed when %s', async (_label, answer) => {
    const fetcher = vi.fn<typeof fetch>(answer);
    const response = await subscribe(subscribeRequest(), deps(fetcher));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'captcha.failed' });
    expect(await count('subscribers')).toBe(0);
  });

  it('grants CORS only to the published site that asked', async () => {
    const response = await subscribe(subscribeRequest(), deps(fakeServices()));
    expect(response.headers.get('access-control-allow-origin')).toBe(ORIGIN);
  });

  it('refuses a Turnstile pass served on another hostname', async () => {
    const response = await subscribe(
      subscribeRequest(),
      deps(fakeServices({ servedOn: 'evil.test' })),
    );
    expect(await response.json()).toEqual({ error: 'captcha.failed' });
    expect(await count('subscribers')).toBe(0);
  });

  it.each([
    ['another action', { action: 'sign-in' }],
    ['another site', { cdata: OTHER }],
    ['the site hostname instead of the studio', { servedOn: 'loja0.plovatto.dev' }],
  ])('refuses a Turnstile pass issued for %s', async (_label, served) => {
    const response = await subscribe(subscribeRequest(), deps(fakeServices(served)));
    expect(await response.json()).toEqual({ error: 'captcha.failed' });
    expect(await count('subscribers')).toBe(0);
  });

  it('answers 201 when linking fails after Asaas billed, and the webhook links later', async () => {
    const failing = {
      prepare: (query: string) => {
        if (query.includes('"asaas_customer_id" = ?')) throw new Error('d1 down');
        return test.DB.prepare(query);
      },
      batch: (statements: D1PreparedStatement[]) => test.DB.batch(statements),
    } as unknown as D1Database;
    const response = await subscribe(subscribeRequest(), deps(fakeServices(), { DB: failing }));
    expect(response.status).toBe(201);
    const row = await test.DB.prepare(
      'select id, asaas_subscription_id as sub from subscribers',
    ).first<{
      id: string;
      sub: string | null;
    }>();
    expect(row?.sub).toBeNull();
    const created = event({
      event: 'SUBSCRIPTION_CREATED',
      subscription: {
        id: 'sub_VXJBYgP2u0eO',
        customer: 'cus_000005401844',
        externalReference: row?.id,
      },
    });
    expect((await webhook(SITE_ID, created)).status).toBe(200);
    expect((await webhook(SITE_ID, created)).status).toBe(200);
    await webhook(SITE_ID, paid);
    expect(await statusOf()).toBe('active');
  });

  it('refuses a failed Turnstile check without spending the limits', async () => {
    const response = await subscribe(subscribeRequest(), deps(fakeServices({ human: false })));
    expect(await response.json()).toEqual({ error: 'captcha.failed' });
    expect(await count('auth_limits')).toBe(0);
  });

  it('allows 10 tries an hour per IP', async () => {
    const fetcher = fakeServices({ asaasStatus: 500 });
    for (let attempt = 0; attempt < 10; attempt += 1) {
      expect((await subscribe(subscribeRequest(), deps(fetcher))).status).toBe(502);
    }
    const response = await subscribe(subscribeRequest(), deps(fetcher));
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: 'request.rate_limited' });
  });

  it.each([
    ['without an Asaas account', OTHER],
    ['when the plan does not fit', SITE_ID],
  ])('is unavailable %s', async (_label, siteId) => {
    const index = siteId === SITE_ID ? 0 : 1;
    await test.BUCKET.put(`sites/${OTHER}/published.json`, siteJson());
    if (siteId === SITE_ID) {
      await test.BUCKET.put(
        `sites/${SITE_ID}/published.json`,
        siteJson().replace('"mensal"', '"anual"'),
      );
    }
    const response = await subscribe(
      subscribeRequest(visitor, { origin: originOf(index) }),
      deps(fakeServices({ cdata: siteId })),
    );
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'subscribe.unavailable' });
    expect(await count('subscribers')).toBe(0);
  });

  it.each([
    ['hidden', { hidden: true }],
    ['with its plan list hidden', { hide: { itens: true } }],
  ])('refuses a plan of a section that is %s', async (_label, section) => {
    await test.BUCKET.put(
      `sites/${SITE_ID}/published.json`,
      siteJson({ on: false }, [BASIC], section),
    );
    const fetcher = fakeServices();
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const response = await subscribe(subscribeRequest(), deps(fetcher));
      expect(response.status).toBe(409);
      expect(await response.json()).toEqual({ error: 'subscribe.unavailable' });
    }
    expect(await count('subscribers')).toBe(0);
    const hosts = fetcher.mock.calls.map(
      ([input]) => new URL(input instanceof Request ? input.url : String(input)).hostname,
    );
    expect(hosts.every((host) => host === 'challenges.cloudflare.com')).toBe(true);
  });

  it('is unavailable while the secrets are missing', async () => {
    const response = await subscribe(subscribeRequest(), deps(fakeServices(), {}, null));
    expect(response.status).toBe(503);
  });

  it('refuses a second open subscription with the same e-mail', async () => {
    await subscribe(subscribeRequest(), deps(fakeServices()));
    const response = await subscribe(subscribeRequest(), deps(fakeServices()));
    expect(await response.json()).toEqual({ error: 'subscribe.duplicate' });
    expect(await count('subscribers')).toBe(1);
  });

  it('keeps nothing when Asaas refuses the details', async () => {
    const response = await subscribe(subscribeRequest(), deps(fakeServices({ asaasStatus: 400 })));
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
    new Request(`https://studio.test/api/planos/asaas/${siteId}`, {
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
    await subscribe(subscribeRequest(), deps(fakeServices()));
  });

  it('applies a paid charge once, however often it arrives', async () => {
    expect((await webhook(SITE_ID, paid)).status).toBe(200);
    expect((await webhook(SITE_ID, paid)).status).toBe(200);
    expect(await statusOf()).toBe('active');
    expect(await count('charges')).toBe(1);
  });

  it('keeps the payment when an older overdue event arrives later', async () => {
    await webhook(SITE_ID, paid);
    await webhook(SITE_ID, {
      ...paid,
      event: 'PAYMENT_OVERDUE',
      dateCreated: '2026-02-01 09:00:00',
    });
    expect(await statusOf()).toBe('active');
  });

  it('cancels on SUBSCRIPTION_DELETED', async () => {
    await webhook(
      SITE_ID,
      event({ event: 'SUBSCRIPTION_DELETED', subscription: { id: 'sub_VXJBYgP2u0eO' } }),
    );
    expect(await statusOf()).toBe('canceled');
  });

  it('refuses a wrong token and the token of another site', async () => {
    expect((await webhook(SITE_ID, paid, 'x'.repeat(64))).status).toBe(401);
    expect(
      (await webhook(SITE_ID, paid, await asaasWebhookToken(WEBHOOK_SECRET, OTHER))).status,
    ).toBe(401);
    expect(await statusOf()).toBe('pending');
  });

  it('changes nothing for a subscription of another site', async () => {
    expect((await webhook(OTHER, paid)).status).toBe(200);
    expect(await statusOf()).toBe('pending');
  });

  it('answers 200 to events it does not handle and 400 to a malformed one', async () => {
    expect((await webhook(SITE_ID, event({ event: 'PAYMENT_CHECKOUT_VIEWED' }))).status).toBe(200);
    expect((await webhook(SITE_ID, { event: 'PAYMENT_RECEIVED' })).status).toBe(400);
  });

  it('refuses an id that is not a site id', async () => {
    expect((await webhook('nope', paid)).status).toBe(404);
  });

  it('is unavailable while the token secret is missing or malformed', async () => {
    const response = await receiveAsaasEvent(
      new Request(`https://studio.test/api/planos/asaas/${SITE_ID}`, { method: 'POST' }),
      SITE_ID,
      deps(fakeServices(), { ASAAS_WEBHOOK_TOKEN: undefined }),
    );
    expect(response.status).toBe(503);
  });

  it('is routed without a session or same-origin check', async () => {
    const response = await worker.fetch(
      new Request(`https://studio.test/api/planos/asaas/${SITE_ID}`, {
        method: 'POST',
        body: JSON.stringify(paid),
      }),
    );
    expect(response.status).toBe(503);
  });

  it('stays within the CPU budget', async () => {
    await expect(assertCpuBudget(() => webhook(SITE_ID, paid))).resolves.toBeUndefined();
  });
});
