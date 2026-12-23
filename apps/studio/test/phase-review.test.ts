import { asaasWebhookToken } from '@marea/apps-kit';
import { publishedKey } from '@marea/schema';
import { env } from 'cloudflare:workers';
import { describe, expect, it, vi } from 'vitest';
import { receiveAsaasEvent } from '../app/apps/asaas-webhook.server.ts';
import { subscribe, type PlansEnv } from '../app/apps/subscribe.server.ts';
import { siteJson } from './plans-site.ts';
import { createOwnedSite as owner, DB, get, outside, post, signInByCode, useApp } from './setup.ts';

useApp();

const bindings = env as unknown as {
  BUCKET: R2Bucket;
  SITE_HOSTS: KVNamespace;
  MASTER_ENCRYPTION_KEY: string;
};

const KEY = `asaas_${'a'.repeat(30)}Z9x2`;
const WEBHOOK_SECRET = 'w'.repeat(40);
const HOST = 'loja.plovatto.dev';
const NOW = Date.UTC(2026, 1, 1, 12);

const answer = (body: unknown) => Promise.resolve(Response.json(body));

const services = () =>
  vi.fn<typeof fetch>(async (input) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    if (url.hostname === 'challenges.cloudflare.com') {
      const cdata = await bindings.SITE_HOSTS.get(`host:${HOST}`);
      return answer({ success: true, hostname: 'studio.test', action: 'visitor-check', cdata });
    }
    if (url.pathname === '/v3/customers') return answer({ id: 'cus_review' });
    return answer({ id: 'sub_review', status: 'ACTIVE' });
  });

const plansEnv = (): PlansEnv => ({
  DB,
  BUCKET: bindings.BUCKET,
  SITE_HOSTS: bindings.SITE_HOSTS,
  TURNSTILE_SECRET_KEY: 'turnstile-secret',
  BETTER_AUTH_URL: 'https://studio.test',
  ASAAS_WEBHOOK_TOKEN: WEBHOOK_SECRET,
});

const deps = () => ({
  env: plansEnv(),
  masterKey: bindings.MASTER_ENCRYPTION_KEY,
  now: () => NOW,
  allowLocalhost: false,
  fetcher: services(),
});

const subscribeAs = (email: string, ip: string) =>
  subscribe(
    new Request('https://studio.test/api/planos/assinar', {
      method: 'POST',
      headers: {
        origin: `https://${HOST}`,
        'content-type': 'application/json',
        'cf-connecting-ip': ip,
      },
      body: JSON.stringify({
        planId: 'basic00001',
        cycle: 'month',
        name: 'Ana',
        email,
        document: '12345678901',
        turnstile: 'token',
      }),
    }),
    deps(),
  );

const paid = (payment: string) => ({
  id: `evt_${payment}`,
  dateCreated: '2026-02-01 10:00:00',
  event: 'PAYMENT_RECEIVED',
  payment: { id: payment, subscription: 'sub_review', value: 49.9, dueDate: '2026-02-01' },
});

const webhook = async (siteId: string, body: unknown) =>
  receiveAsaasEvent(
    new Request(`https://studio.test/api/planos/asaas/${siteId}`, {
      method: 'POST',
      headers: {
        'asaas-access-token': await asaasWebhookToken(WEBHOOK_SECRET, siteId),
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
    }),
    siteId,
    deps(),
  );

const statuses = () =>
  DB.prepare('select status from subscribers')
    .all<{ status: string }>()
    .then((result) => result.results.map((row) => row.status));

describe('phase 4 review: connect, plans, subscribe, webhook and admin', () => {
  it('carries one subscriber from the editor settings to the admin panel and back to canceled', async () => {
    const { cookie, id } = await owner();
    await post(`/editar/${id}/asaas`, { apiKey: KEY, environment: 'sandbox' }, { cookie });
    await bindings.BUCKET.put(publishedKey(id), siteJson());
    await bindings.SITE_HOSTS.put(`host:${HOST}`, id);

    const created = await subscribeAs('ana@example.test', '203.0.113.9');
    expect(created.status).toBe(201);
    expect(await statuses()).toEqual(['pending']);

    expect((await webhook(id, paid('pay_review'))).status).toBe(200);
    expect((await webhook(id, paid('pay_review'))).status).toBe(200);
    expect(await statuses()).toEqual(['active']);
    expect(
      (await DB.prepare('select count(*) as total from charges').first<{ total: number }>())?.total,
    ).toBe(1);

    const list = await (await get(`/admin/${id}/assinantes`, cookie)).text();
    expect(list).toContain('ana@example.test');

    outside.asaasCalls.length = 0;
    const cancel = await post(
      `/admin/${id}/acao`,
      {
        back: 'assinantes',
        action: 'cancel',
        confirm: 'yes',
        subscriberId:
          (await DB.prepare('select id from subscribers').first<{ id: string }>())?.id ?? '',
      },
      { cookie },
    );
    expect(cancel.headers.get('location')).toContain('feito=1');
    expect(outside.asaasCalls).toMatchObject([
      { method: 'DELETE', path: '/v3/subscriptions/sub_review' },
    ]);
    expect(await statuses()).toEqual(['canceled']);
  });

  it('keeps another tenant out of the panel and out of the subscriber data', async () => {
    const { cookie, id } = await owner('ana@example.com', 'loja');
    await post(`/editar/${id}/asaas`, { apiKey: KEY, environment: 'sandbox' }, { cookie });
    await bindings.BUCKET.put(publishedKey(id), siteJson());
    await bindings.SITE_HOSTS.put(`host:${HOST}`, id);
    await subscribeAs('ana@example.test', '203.0.113.9');

    const stranger = await signInByCode('eve@example.com');
    expect((await get(`/admin/${id}/assinantes`, stranger)).status).toBe(404);
    expect((await get(`/admin/${id}`, stranger)).status).toBe(404);
  });
});
