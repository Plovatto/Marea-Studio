import { asaasWebhookToken } from '@marea/apps-kit';
import { env } from 'cloudflare:workers';
import { vi } from 'vitest';
import { receiveAsaasEvent } from '../app/apps/asaas-webhook.server.ts';
import { subscribe, type PlansEnv } from '../app/apps/subscribe.server.ts';
import { DB } from './setup.ts';

export const bindings = env as unknown as {
  BUCKET: R2Bucket;
  SITE_HOSTS: KVNamespace;
  MASTER_ENCRYPTION_KEY: string;
};

export const KEY = `asaas_${'a'.repeat(30)}Z9x2`;
const WEBHOOK_SECRET = 'w'.repeat(40);
export const HOST = 'loja.plovatto.dev';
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

export const subscribeAs = (email: string, ip: string) =>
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
        document: '52998224725',
        turnstile: 'token',
      }),
    }),
    deps(),
  );

export const paid = (payment: string) => ({
  id: `evt_${payment}`,
  dateCreated: '2026-02-01 10:00:00',
  event: 'PAYMENT_RECEIVED',
  payment: { id: payment, subscription: 'sub_review', value: 49.9, dueDate: '2026-02-01' },
});

export const webhook = async (siteId: string, body: unknown) =>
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
