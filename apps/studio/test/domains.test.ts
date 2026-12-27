import {
  createExecutionContext,
  createScheduledController,
  waitOnExecutionContext,
} from 'cloudflare:test';
import { restoreSite, suspendSite } from '@marea/db';
import { env } from 'cloudflare:workers';
import { challengeNameOf, DOMAIN_LIMITS } from '@marea/schema';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../workers/app.ts';
import { cloudflare, TOKEN, ZONE } from './cloudflare-fake.ts';
import { dns } from './dns-fake.ts';
import * as app from './setup.ts';

const { DB, ORIGIN, errorOf, get, post, withApp, withSetting } = app;
const { createOwnedSite: owner, postBody: send } = app;

withApp();

const { BUCKET, SITE_HOSTS } = env as unknown as { BUCKET: R2Bucket; SITE_HOSTS: KVNamespace };

const HOST = 'www.loja.com.br';
const HTTP = 'http';

beforeEach(async () => {
  await Promise.all(
    [HOST, 'www.nobody.com.br', 'loja.plovatto.dev'].map((name) =>
      SITE_HOSTS.delete(`host:${name}`),
    ),
  );
});
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const GAP = 31_000;

const pagePath = (siteId: string) => `/editar/${siteId}/dominios`;

const act = (cookie: string, siteId: string, fields: Record<string, string>) =>
  post(pagePath(siteId), fields, { cookie });

const connect = (cookie: string, siteId: string, hostname = HOST) =>
  act(cookie, siteId, { intent: 'connect', hostname });

const row = (hostname = HOST) =>
  DB.prepare('select * from domains where hostname = ?').bind(hostname).first<{
    id: string;
    site_id: string;
    state: string;
    reason: string | null;
    provider_id: string | null;
    challenge: string;
    verified_at: number | null;
    updated_at: number;
    checked_at: number | null;
  }>();

const total = async () =>
  (await DB.prepare('select count(*) as total from domains').first<{ total: number }>())?.total;

const kv = (hostname = HOST) => SITE_HOSTS.get(`host:${hostname}`);

const kvWrites = async () =>
  (await DB.prepare('select sum(count) as total from kv_writes').first<{ total: number }>())
    ?.total ?? 0;

const later = (ms: number) => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.now() + ms);
};

const providerCalls = (method: string) =>
  cloudflare.calls.filter((call) => call.method === method).length;

function setProvider(hostname: string, status: string, ssl = status) {
  const entry = [...cloudflare.hostnames.values()].find((item) => item.hostname === hostname);
  if (!entry) throw new Error('provider has no such hostname');
  entry.status = status;
  entry.ssl.status = ssl;
}

const checkNow = async (cookie: string, siteId: string, hostname = HOST) => {
  later(GAP);
  const found = await row(hostname);
  return act(cookie, siteId, { intent: 'check', id: found?.id ?? 'missing' });
};

async function prove(hostname = HOST) {
  const found = await row(hostname);
  dns.records.set(challengeNameOf(hostname), [found?.challenge ?? 'missing']);
}

async function proved(hostname = HOST, email = 'ana@example.com', slug = 'loja') {
  const site = await owner(email, slug);
  const response = await connect(site.cookie, site.id, hostname);
  expect(response.status).toBe(302);
  await prove(hostname);
  return site;
}

async function connected(hostname = HOST, email = 'ana@example.com', slug = 'loja') {
  const site = await proved(hostname, email, slug);
  expect((await checkNow(site.cookie, site.id, hostname)).status).toBe(302);
  return site;
}

async function activeDomain(hostname = HOST) {
  const site = await connected(hostname);
  setProvider(hostname, 'active');
  expect((await checkNow(site.cookie, site.id, hostname)).status).toBe(302);
  expect((await row(hostname))?.state).toBe('active');
  return site;
}

const remove = async (cookie: string, siteId: string) => {
  const found = await row();
  return act(cookie, siteId, { intent: 'remove', id: found?.id ?? '' });
};

const publish = (siteId: string) => BUCKET.put(`sites/${siteId}/published.json`, '{}');

const frame = (siteId: string, origin: string) =>
  get(`/verificar/${siteId}?origin=${encodeURIComponent(origin)}`);

const preflight = (origin: string) =>
  worker.fetch(
    new Request(`${ORIGIN}/api/estatisticas/contar`, {
      method: 'POST',
      headers: { origin, 'content-type': 'text/plain' },
      body: '{}',
    }),
  );

async function expectRefused(siteId: string, origin: string) {
  expect((await frame(siteId, origin)).status).toBe(404);
  expect((await preflight(origin)).status).toBe(403);
}

async function expectDemoted() {
  expect(await row()).toMatchObject({ state: 'error', reason: 'dns' });
  expect(await kv()).toBeNull();
}

async function expectActive(siteId: string) {
  expect(await row()).toMatchObject({ state: 'active', reason: null });
  expect(await kv()).toBe(siteId);
}

async function seedHolders(siteId: string, withProof: boolean) {
  for (let index = 0; index < DOMAIN_LIMITS.total; index += 1) {
    await DB.prepare(
      "insert into domains (id, site_id, hostname, state, challenge, verified_at, created_at, updated_at) values (?, ?, ?, 'pending', ?, ?, 0, 0)",
    )
      .bind(
        `id-${String(index)}`,
        siteId,
        `seed${String(index)}.example.com`,
        `marea-${String(index).padStart(32, '0')}`,
        withProof ? 1 : null,
      )
      .run();
  }
}

const sweep = async () => {
  const context = createExecutionContext();
  worker.scheduled(createScheduledController(), env, context);
  await waitOnExecutionContext(context);
};

describe('connecting a domain', () => {
  it('stores a pending domain with its challenge and calls the provider only after the proof', async () => {
    const { cookie, id } = await owner();

    const response = await connect(cookie, id, '  WWW.Loja.com.br ');

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe(pagePath(id));
    expect(await row()).toMatchObject({
      site_id: id,
      state: 'pending',
      reason: null,
      provider_id: null,
      verified_at: null,
    });
    expect((await row())?.challenge).toMatch(/^marea-[0-9a-f]{32}$/);
    expect(dns.calls).toEqual([]);
    expect(cloudflare.calls).toEqual([]);
    await prove();
    await checkNow(cookie, id);
    const [call] = cloudflare.calls;
    expect(call).toMatchObject({
      method: 'POST',
      path: `/client/v4/zones/${ZONE}/custom_hostnames`,
      token: `Bearer ${TOKEN}`,
    });
    expect(JSON.parse(call?.body ?? '{}')).toEqual({
      hostname: HOST,
      ssl: { method: 'http', type: 'dv', settings: { min_tls_version: '1.2' } },
    });
    expect(await row()).toMatchObject({ state: 'pending', provider_id: 'cf-1' });
    expect(await row()).not.toMatchObject({ verified_at: null });
    expect(await kv()).toBeNull();
  });

  it('shows the DNS instruction and the state on the page', async () => {
    const { cookie, id } = await connected();

    const html = await (await get(pagePath(id), cookie, 'en')).text();

    expect(html).toContain(HOST);
    expect(html).toContain('Waiting for DNS');
    expect(html).toContain('sites.plovatto.dev');
    expect(html).toContain('data-state="pending"');
  });

  it('keeps showing the TXT record, asking to keep it, before and after the proof and the activation', async () => {
    const { cookie, id } = await owner();
    await connect(cookie, id);
    const token = (await row())?.challenge ?? '';
    const page = async () => (await get(pagePath(id), cookie, 'en')).text();

    const before = await page();
    await prove();
    await checkNow(cookie, id);
    const proved = await page();
    setProvider(HOST, 'active');
    await checkNow(cookie, id);
    const active = await page();

    expect(before).toContain(challengeNameOf(HOST));
    for (const html of [before, proved, active]) {
      expect(html).toContain(token);
      expect(html).toContain('Keep this record');
    }
    expect(active).toContain('data-state="active"');
  });

  it('answers the same request twice with one domain and one provider call', async () => {
    const { cookie, id } = await connected();

    expect((await connect(cookie, id)).status).toBe(302);

    expect(await total()).toBe(1);
    expect(providerCalls('POST')).toBe(1);
    expect(cloudflare.hostnames.size).toBe(1);
  });

  it.each([
    'https://www.loja.com.br',
    'www.loja.com.br/path',
    'www.loja.com.br:8443',
    '*.loja.com.br',
    '127.0.0.1',
    'localhost',
    'loja',
    'a..b.com',
    'loja.plovatto.dev',
    'plovatto.dev',
    'sites.plovatto.dev',
    'loja.test',
    '',
    `${'a'.repeat(64)}.com`,
  ])('refuses the hostname %j before any call', async (hostname) => {
    const { cookie, id } = await owner();

    const response = await connect(cookie, id, hostname);

    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe('domain.invalid');
    expect(await total()).toBe(0);
    expect(cloudflare.calls).toEqual([]);
  });

  it('refuses a request without a hostname field', async () => {
    const { cookie, id } = await owner();

    const response = await act(cookie, id, { intent: 'connect', other: 'x' });

    expect(await errorOf(response)).toBe('domain.invalid');
  });

  it.each([{}, { intent: 'delete' }, { intent: '' }, { hostname: HOST }])(
    'refuses an unknown or missing intent %j',
    async (fields) => {
      const { cookie, id } = await owner();

      const response = await act(cookie, id, fields);

      expect(response.status).toBe(400);
      expect(await errorOf(response)).toBe('request.invalid');
      expect(await total()).toBe(0);
    },
  );

  it('says the service is unavailable, and stores nothing, without the provider credentials', async () => {
    const { cookie, id } = await owner();

    await withSetting('CF_API_TOKEN', '', async () => {
      const response = await connect(cookie, id);

      expect(response.status).toBe(503);
      expect(await errorOf(response)).toBe('domain.unavailable');
      const html = await (await get(pagePath(id), cookie, 'en')).text();
      expect(html).toContain('not enabled on this server yet');
    });
    await withSetting('CF_ZONE_ID', 'not-a-zone', async () => {
      expect(await errorOf(await connect(cookie, id))).toBe('domain.unavailable');
    });
    expect(await total()).toBe(0);
    expect(cloudflare.calls).toEqual([]);
  });

  it('keeps the domain pending, without an error, while the provider is down', async () => {
    const { cookie, id } = await proved();
    cloudflare.mode = 'down';

    const response = await checkNow(cookie, id);

    expect(response.status).toBe(503);
    expect(await row()).toMatchObject({ state: 'pending', provider_id: null });
    cloudflare.mode = 'ok';
    expect((await checkNow(cookie, id)).status).toBe(302);
    expect(await row()).toMatchObject({ state: 'pending', provider_id: 'cf-1' });
  });

  it.each(['forbidden', 'limited'] as const)(
    'treats a provider that answers %s as unavailable, never as an error of the domain',
    async (mode) => {
      const { cookie, id } = await proved();
      cloudflare.mode = mode;

      expect(await errorOf(await checkNow(cookie, id))).toBe('domain.unavailable');

      expect(await row()).toMatchObject({ state: 'pending', reason: null, provider_id: null });
    },
  );

  it('marks a hostname the provider refuses as an error and retries it on request', async () => {
    const { cookie, id } = await proved();
    cloudflare.mode = 'refuse';

    expect((await checkNow(cookie, id)).status).toBe(302);

    expect(await row()).toMatchObject({ state: 'error', reason: 'provider', provider_id: null });
    cloudflare.mode = 'ok';
    await checkNow(cookie, id);
    expect(await row()).toMatchObject({ state: 'pending', reason: null, provider_id: 'cf-1' });
  });

  it('adopts a hostname that already exists at the provider once the domain is proved', async () => {
    const { cookie, id } = await proved();
    cloudflare.hostnames.set('cf-old', {
      id: 'cf-old',
      hostname: HOST,
      status: 'pending',
      ssl: { status: 'pending_validation' },
    });

    expect((await checkNow(cookie, id)).status).toBe(302);

    expect(await row()).toMatchObject({ state: 'pending', provider_id: 'cf-old' });
    expect(cloudflare.hostnames.size).toBe(1);
  });
});

describe('proving that the domain is yours', () => {
  it('does not create the hostname at the provider before the TXT record exists', async () => {
    const { cookie, id } = await owner();
    await connect(cookie, id);

    await checkNow(cookie, id);

    expect(await row()).toMatchObject({ state: 'pending', verified_at: null, provider_id: null });
    expect(cloudflare.calls).toEqual([]);
  });

  it.each([
    ['another token', () => 'marea-00000000000000000000000000000000'],
    ['the token with extra text', (token: string) => `x ${token}`],
    ['the token on another name', () => ''],
  ])('does not accept %s as the proof', async (_label, valueOf) => {
    const { cookie, id } = await owner();
    await connect(cookie, id);
    const token = (await row())?.challenge ?? '';
    const name =
      valueOf(token) === '' ? challengeNameOf('www.other.com.br') : challengeNameOf(HOST);
    dns.records.set(name, [valueOf(token) || token]);

    await checkNow(cookie, id);

    expect(await row()).toMatchObject({ verified_at: null });
    expect(cloudflare.calls).toEqual([]);
  });

  it('does not activate a domain that points to us but has no proof, even if the provider is active', async () => {
    const { cookie, id } = await owner();
    cloudflare.hostnames.set('cf-leftover', {
      id: 'cf-leftover',
      hostname: HOST,
      status: 'active',
      ssl: { status: 'active' },
    });
    await connect(cookie, id);

    await checkNow(cookie, id);
    await publish(id);

    expect(await row()).toMatchObject({ state: 'pending', verified_at: null });
    expect(await kv()).toBeNull();
    expect((await frame(id, `https://${HOST}`)).status).toBe(404);
  });

  it('treats a DNS service that is down as unavailable without changing the domain', async () => {
    const { cookie, id } = await owner();
    await connect(cookie, id);
    dns.mode = 'down';

    const response = await checkNow(cookie, id);

    expect(response.status).toBe(503);
    expect(await row()).toMatchObject({ state: 'pending', verified_at: null });
  });
});

describe('limits', () => {
  it('lets one site hold a few domains and then refuses', async () => {
    const { cookie, id } = await owner();
    for (let index = 0; index < DOMAIN_LIMITS.perSite; index += 1) {
      expect((await connect(cookie, id, `d${String(index)}.example.com`)).status).toBe(302);
    }

    const response = await connect(cookie, id, 'extra.example.com');

    expect(response.status).toBe(409);
    expect(await errorOf(response)).toBe('domain.limit_site');
    expect(await total()).toBe(DOMAIN_LIMITS.perSite);
  });

  it('limits the domains one user connects in a day', async () => {
    const { cookie, id } = await owner();
    for (let index = 0; index < DOMAIN_LIMITS.dailyAdds; index += 1) {
      const hostname = `d${String(index)}.example.com`;
      await connect(cookie, id, hostname);
      const found = await row(hostname);
      await act(cookie, id, { intent: 'remove', id: found?.id ?? '' });
    }

    const response = await connect(cookie, id, 'late.example.com');

    expect(response.status).toBe(429);
    expect(await errorOf(response)).toBe('domain.daily_limit');
  });
});

describe('checking a domain', () => {
  it('does not call the provider again inside the gap', async () => {
    const { cookie, id } = await connected();
    const found = await row();

    const response = await act(cookie, id, { intent: 'check', id: found?.id ?? '' });

    expect(response.status).toBe(302);
    expect(providerCalls('GET')).toBe(0);
  });

  it('keeps waiting while the provider says pending', async () => {
    const { cookie, id } = await connected();

    await checkNow(cookie, id);

    expect(providerCalls('GET')).toBe(1);
    expect(await row()).toMatchObject({ state: 'pending' });
    expect(await kv()).toBeNull();
  });

  it('activates the domain and maps the host to the site once the provider is active', async () => {
    const { cookie, id } = await connected();
    const before = await kvWrites();
    setProvider(HOST, 'active');

    await checkNow(cookie, id);

    await expectActive(id);
    expect((await kvWrites()) - before).toBe(1);
  });

  it('waits for the certificate even when the hostname is active', async () => {
    const { cookie, id } = await connected();
    setProvider(HOST, 'active', 'pending_issuance');

    await checkNow(cookie, id);

    expect(await row()).toMatchObject({ state: 'pending' });
    expect(await kv()).toBeNull();
  });

  it('spends no extra host write when an active domain is checked again', async () => {
    const { cookie, id } = await activeDomain();
    const before = await kvWrites();
    const put = vi.spyOn(SITE_HOSTS, 'put');

    await checkNow(cookie, id);

    expect(await row()).toMatchObject({ state: 'active' });
    expect(put).not.toHaveBeenCalled();
    expect(await kvWrites()).toBe(before);
  });

  it.each([
    ['moved', 'active', 'dns'],
    ['blocked', 'pending_validation', 'dns'],
    ['pending', 'validation_timed_out', 'ssl'],
  ])(
    'turns an active domain into an error and unmaps it when it becomes %s',
    async (status, ssl, reason) => {
      const { cookie, id } = await activeDomain();
      setProvider(HOST, status, ssl);

      await checkNow(cookie, id);

      expect(await row()).toMatchObject({ state: 'error', reason });
      expect(await kv()).toBeNull();
    },
  );

  it('recovers an error domain when the provider is active again', async () => {
    const { cookie, id } = await activeDomain();
    setProvider(HOST, 'moved', 'active');
    await checkNow(cookie, id);
    setProvider(HOST, 'active');

    await checkNow(cookie, id);

    await expectActive(id);
  });

  it('makes the domain due again soon when the host mapping could not be written, and the sweep repairs it', async () => {
    const { cookie, id } = await connected();
    setProvider(HOST, 'active');
    const write = vi.spyOn(SITE_HOSTS, 'put').mockRejectedValueOnce(new Error('storage down'));

    const failed = await checkNow(cookie, id);

    expect(failed.status).toBe(500);
    expect(await row()).toMatchObject({ state: 'active', checked_at: 0 });
    expect(await kv()).toBeNull();
    await sweep();
    expect(await kv()).toBe(id);
    expect((await row())?.checked_at).not.toBe(0);
    write.mockRestore();
  });

  it('repairs a missing mapping of an active domain even when the provider briefly says pending', async () => {
    const { cookie, id } = await activeDomain();
    await SITE_HOSTS.delete(`host:${HOST}`);
    setProvider(HOST, 'pending', 'pending_validation');

    await checkNow(cookie, id);

    expect(await row()).toMatchObject({ state: 'active' });
    expect(await kv()).toBe(id);
  });

  it('recreates a hostname the provider lost, then follows it', async () => {
    const { cookie, id } = await connected();
    cloudflare.hostnames.clear();

    await checkNow(cookie, id);
    expect(await row()).toMatchObject({ state: 'error', reason: 'provider' });
    await checkNow(cookie, id);

    expect(await row()).toMatchObject({ state: 'pending', provider_id: 'cf-2' });
  });

  it('calls the provider once for two checks at the same time', async () => {
    const { cookie, id } = await connected();
    const found = await row();
    later(GAP);

    await Promise.all([
      act(cookie, id, { intent: 'check', id: found?.id ?? '' }),
      act(cookie, id, { intent: 'check', id: found?.id ?? '' }),
    ]);

    expect(providerCalls('GET')).toBe(1);
  });

  it('leaves the domain pending when the host write budget is spent', async () => {
    const { cookie, id } = await connected();
    setProvider(HOST, 'active');
    await DB.prepare(
      'insert into kv_writes (day, count) values (?, ?) on conflict (day) do update set count = excluded.count',
    )
      .bind(new Date().toISOString().slice(0, 10), 999)
      .run();

    await checkNow(cookie, id);

    expect(await row()).toMatchObject({ state: 'pending' });
    expect(await kv()).toBeNull();
  });

  it('answers 503 when the provider is down during a manual check', async () => {
    const { cookie, id } = await connected();
    cloudflare.mode = 'down';

    const response = await checkNow(cookie, id);

    expect(response.status).toBe(503);
    expect(await errorOf(response)).toBe('domain.unavailable');
  });
});

describe('the hourly sweep', () => {
  it('activates a pending domain that the provider now reports active', async () => {
    const { id } = await connected();
    setProvider(HOST, 'active');
    later(11 * MINUTE);

    await sweep();

    expect(await row()).toMatchObject({ state: 'active' });
    expect(await kv()).toBe(id);
  });

  it('leaves a recently checked pending domain alone', async () => {
    await connected();
    later(MINUTE);

    await sweep();

    expect(providerCalls('GET')).toBe(0);
  });

  it('re-checks an active domain after a day and unmaps it when DNS moved', async () => {
    await activeDomain();
    setProvider(HOST, 'moved');
    later(2 * DAY);

    await sweep();

    await expectDemoted();
  });

  it('survives a provider that is down and does nothing without credentials', async () => {
    await connected();
    later(11 * MINUTE);
    cloudflare.mode = 'down';
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await sweep();

    expect(await row()).toMatchObject({ state: 'pending' });
    expect(log).toHaveBeenCalledWith(
      'domain check failed',
      'ProviderUnavailable',
      expect.any(String),
    );
    cloudflare.calls.length = 0;
    later(11 * MINUTE);
    await withSetting('CF_API_TOKEN', '', async () => {
      await sweep();
    });
    expect(cloudflare.calls).toEqual([]);
  });
});

describe('removing a domain', () => {
  it('removes the hostname at the provider, the host mapping and the row', async () => {
    const { cookie, id } = await activeDomain();
    const response = await remove(cookie, id);

    expect(response.status).toBe(302);
    expect(await row()).toBeNull();
    expect(await kv()).toBeNull();
    expect(cloudflare.hostnames.size).toBe(0);
    expect(providerCalls('DELETE')).toBe(1);
  });

  it('tells a repeated removal apart without a second provider call', async () => {
    const { cookie, id } = await connected();
    const found = await row();
    await act(cookie, id, { intent: 'remove', id: found?.id ?? '' });

    const again = await act(cookie, id, { intent: 'remove', id: found?.id ?? '' });

    expect(again.status).toBe(404);
    expect(providerCalls('DELETE')).toBe(1);
  });

  it('keeps everything when the provider is down, and finishes after it returns', async () => {
    const { cookie, id } = await activeDomain();
    const found = await row();
    cloudflare.mode = 'down';

    const response = await act(cookie, id, { intent: 'remove', id: found?.id ?? '' });

    expect(response.status).toBe(503);
    expect(await row()).not.toBeNull();
    expect(await kv()).toBe(id);
    cloudflare.mode = 'ok';
    expect((await act(cookie, id, { intent: 'remove', id: found?.id ?? '' })).status).toBe(302);
    expect(await row()).toBeNull();
  });

  it('removes a domain the provider never created without calling it', async () => {
    const { cookie, id } = await owner();
    cloudflare.mode = 'down';
    await connect(cookie, id);
    const found = await row();
    cloudflare.calls.length = 0;

    const response = await act(cookie, id, { intent: 'remove', id: found?.id ?? '' });

    expect(response.status).toBe(302);
    expect(cloudflare.calls).toEqual([]);
    expect(await total()).toBe(0);
  });

  it('removes the provider hostnames and the host mappings when the site is deleted', async () => {
    const { cookie, id } = await activeDomain();

    const response = await send(`/editar/${id}/apagar`, cookie, '{"confirm":"loja"}');

    expect(response.status).toBe(200);
    expect(await total()).toBe(0);
    expect(await kv()).toBeNull();
    expect(cloudflare.hostnames.size).toBe(0);
  });

  it('keeps the site when the provider is down while deleting, and deletes it on retry', async () => {
    const { cookie, id } = await activeDomain();
    cloudflare.mode = 'down';

    const response = await send(`/editar/${id}/apagar`, cookie, '{"confirm":"loja"}');

    expect(response.status).toBe(503);
    expect(await app.jsonErrorOf(response)).toBe('domain.unavailable');
    expect(await DB.prepare('select id from sites where id = ?').bind(id).first()).not.toBeNull();
    expect(await total()).toBe(1);
    cloudflare.mode = 'ok';
    expect((await send(`/editar/${id}/apagar`, cookie, '{"confirm":"loja"}')).status).toBe(200);
    expect(await total()).toBe(0);
    expect(cloudflare.hostnames.size).toBe(0);
  });
});

describe('leaving nothing behind', () => {
  const dropRowOnNextCall = () => {
    cloudflare.hook = async () => {
      cloudflare.hook = null;
      await DB.prepare('delete from domains where hostname = ?').bind(HOST).run();
    };
  };

  const spendHostWrites = () =>
    DB.prepare(
      'insert into kv_writes (day, count) values (?, 999) on conflict (day) do update set count = excluded.count',
    )
      .bind(new Date().toISOString().slice(0, 10))
      .run();

  it.each([null, 'cf-stale'])(
    'removes the provider hostname by name when the row holds the id %j',
    async (saved) => {
      const { cookie, id } = await connected();
      await DB.prepare('update domains set provider_id = ? where hostname = ?')
        .bind(saved, HOST)
        .run();
      const response = await remove(cookie, id);

      expect(response.status).toBe(302);
      expect(cloudflare.hostnames.size).toBe(0);
      expect(await row()).toBeNull();
    },
  );

  it('removes the provider hostname when the domain is removed while it is being created', async () => {
    const { cookie, id } = await proved();
    dropRowOnNextCall();

    await checkNow(cookie, id);

    expect(await row()).toBeNull();
    expect(cloudflare.hostnames.size).toBe(0);
  });

  it('leaves no host mapping when the domain is removed while it is being activated', async () => {
    const { cookie, id } = await connected();
    setProvider(HOST, 'active');
    dropRowOnNextCall();

    await checkNow(cookie, id);

    expect(await row()).toBeNull();
    expect(await kv()).toBeNull();
    expect(cloudflare.hostnames.size).toBe(0);
  });

  it('unmaps and deletes without the daily host write budget when a domain is removed', async () => {
    const { cookie, id } = await activeDomain();
    await spendHostWrites();
    const response = await remove(cookie, id);

    expect(response.status).toBe(302);
    expect(await kv()).toBeNull();
    expect(await row()).toBeNull();
  });

  it('unmaps without the daily host write budget when the site is deleted', async () => {
    const { cookie, id } = await activeDomain();
    await spendHostWrites();

    const response = await send(`/editar/${id}/apagar`, cookie, '{"confirm":"loja"}');

    expect(response.status).toBe(200);
    expect(await kv()).toBeNull();
    expect(cloudflare.hostnames.size).toBe(0);
  });

  it('removes an unproved domain after a week without calling the provider', async () => {
    const { cookie, id } = await owner();
    await connect(cookie, id);
    later(8 * DAY);

    await sweep();

    expect(await row()).toBeNull();
    expect(cloudflare.calls).toEqual([]);
  });

  it('removes a domain that stays pending for a week, at the provider too, and frees its place', async () => {
    await connected();
    later(8 * DAY);

    await sweep();

    expect(await row()).toBeNull();
    expect(cloudflare.hostnames.size).toBe(0);
    expect(await total()).toBe(0);
  });

  it('never moves an error domain back to pending by itself, and removes it after 30 days', async () => {
    const { cookie, id } = await activeDomain();
    setProvider(HOST, 'moved', 'active');
    await checkNow(cookie, id);
    expect(await row()).toMatchObject({ state: 'error', reason: 'dns' });
    setProvider(HOST, 'pending', 'pending_validation');

    later(2 * DAY);
    await sweep();
    expect(await row()).toMatchObject({ state: 'error', reason: 'dns' });
    later(31 * DAY);
    await sweep();

    expect(await row()).toBeNull();
    expect(cloudflare.hostnames.size).toBe(0);
  });

  it('lets the owner retry an error domain by hand', async () => {
    const { cookie, id } = await activeDomain();
    setProvider(HOST, 'moved', 'active');
    await checkNow(cookie, id);
    setProvider(HOST, 'pending', 'pending_validation');

    await checkNow(cookie, id);

    expect(await row()).toMatchObject({ state: 'pending', reason: null });
  });
});

describe('the newest proof wins', () => {
  const rowOf = (siteId: string) =>
    DB.prepare('select * from domains where hostname = ? and site_id = ?')
      .bind(HOST, siteId)
      .first<{
        id: string;
        state: string;
        verified_at: number | null;
        provider_id: string | null;
        challenge: string;
      }>();

  const proveFor = async (siteId: string) => {
    const found = await rowOf(siteId);
    dns.records.set(challengeNameOf(HOST), [found?.challenge ?? 'missing']);
  };

  const checkRow = async (cookie: string, siteId: string) => {
    later(GAP);
    const found = await rowOf(siteId);
    return act(cookie, siteId, { intent: 'check', id: found?.id ?? 'missing' });
  };

  it('lets two sites connect the same hostname and keeps neither out', async () => {
    const first = await owner();
    const second = await owner('bob@example.com', 'outra');

    expect((await connect(first.cookie, first.id)).status).toBe(302);
    expect((await connect(second.cookie, second.id)).status).toBe(302);

    expect(await total()).toBe(2);
    expect((await rowOf(first.id))?.challenge).not.toBe((await rowOf(second.id))?.challenge);
  });

  it('gives the hostname to the owner who proves it, and drops the pre-claim', async () => {
    const squatter = await owner();
    await connect(squatter.cookie, squatter.id);
    const real = await owner('bob@example.com', 'outra');
    await connect(real.cookie, real.id);
    await proveFor(real.id);

    expect((await checkRow(real.cookie, real.id)).status).toBe(302);

    expect(await rowOf(squatter.id)).toBeNull();
    expect(await rowOf(real.id)).toMatchObject({ state: 'pending', provider_id: 'cf-1' });
    expect((await rowOf(real.id))?.verified_at).not.toBeNull();
    expect(await total()).toBe(1);
  });

  it('gives an active hostname to the site that proves it later, and adopts the provider hostname', async () => {
    const first = await activeDomain();
    await publish(first.id);
    const second = await owner('bob@example.com', 'outra');
    await connect(second.cookie, second.id);
    await proveFor(second.id);

    await checkRow(second.cookie, second.id);

    expect(await rowOf(first.id)).toBeNull();
    expect(await rowOf(second.id)).toMatchObject({ state: 'active', provider_id: 'cf-1' });
    expect(await kv()).toBe(second.id);
    expect(cloudflare.hostnames.size).toBe(1);
    expect(providerCalls('DELETE')).toBe(0);
    expect((await frame(first.id, `https://${HOST}`)).status).toBe(404);
  });

  it('unmaps the loser right away when the winner is not active yet', async () => {
    const first = await activeDomain();
    const second = await owner('bob@example.com', 'outra');
    await connect(second.cookie, second.id);
    await proveFor(second.id);
    cloudflare.hostnames.clear();

    await checkRow(second.cookie, second.id);

    expect(await rowOf(first.id)).toBeNull();
    expect(await kv()).toBeNull();
  });

  it('keeps a mapping that already belongs to the winner when the loser is evicted', async () => {
    const first = await activeDomain();
    const second = await owner('bob@example.com', 'outra');
    await connect(second.cookie, second.id);
    await proveFor(second.id);
    await SITE_HOSTS.put(`host:${HOST}`, second.id);

    await checkRow(second.cookie, second.id);

    expect(await rowOf(first.id)).toBeNull();
    expect(await kv()).toBe(second.id);
  });

  const winnerAppearsDuringCheck = (loserSiteId: string, winnerSiteId: string, state: string) => {
    cloudflare.hook = async () => {
      cloudflare.hook = null;
      await DB.prepare('delete from domains where site_id = ? and hostname = ?')
        .bind(loserSiteId, HOST)
        .run();
      await DB.prepare(
        "insert into domains (id, site_id, hostname, state, provider_id, challenge, verified_at, created_at, updated_at) values ('winner-1', ?, ?, ?, 'cf-1', 'marea-00000000000000000000000000000001', 1, 1, 1)",
      )
        .bind(winnerSiteId, HOST, state)
        .run();
      if (state === 'active') await SITE_HOSTS.put(`host:${HOST}`, winnerSiteId);
    };
  };

  it('does not remove a provider hostname the winner adopted when a late check of the loser ends', async () => {
    const first = await activeDomain();
    const second = await owner('bob@example.com', 'outra');
    winnerAppearsDuringCheck(first.id, second.id, 'pending');
    setProvider(HOST, 'active');

    await checkNow(first.cookie, first.id);

    expect(providerCalls('DELETE')).toBe(0);
    expect(cloudflare.hostnames.size).toBe(1);
  });

  it('leaves the mapping of an active winner alone when a late check of the loser ends', async () => {
    const first = await activeDomain();
    const second = await owner('bob@example.com', 'outra');
    winnerAppearsDuringCheck(first.id, second.id, 'active');

    await checkNow(first.cookie, first.id);

    expect(await kv()).toBe(second.id);
    expect(providerCalls('DELETE')).toBe(0);
  });

  it('repairs a mapping that was left behind when the storage failed, on the next check', async () => {
    const first = await activeDomain();
    const second = await owner('bob@example.com', 'outra');
    await connect(second.cookie, second.id);
    await proveFor(second.id);
    setProvider(HOST, 'pending', 'pending_validation');
    const unmap = vi.spyOn(SITE_HOSTS, 'delete').mockRejectedValueOnce(new Error('storage down'));

    const failed = await checkRow(second.cookie, second.id);

    expect(failed.status).toBe(500);
    expect(await rowOf(first.id)).toBeNull();
    expect(await kv()).toBe(first.id);
    expect((await checkRow(second.cookie, second.id)).status).toBe(302);
    expect(await kv()).toBeNull();
    expect(await rowOf(second.id)).toMatchObject({ state: 'pending' });
    unmap.mockRestore();
  });

  it('does not count unproved domains against the 100 of the product', async () => {
    const other = await owner('bob@example.com', 'outra');
    await seedHolders(other.id, false);
    const { cookie, id } = await proved();

    expect((await checkNow(cookie, id)).status).toBe(302);

    expect(await row()).toMatchObject({ state: 'pending', provider_id: 'cf-1' });
  });

  it('refuses the proof that would be the 101st and says the places are full', async () => {
    const other = await owner('bob@example.com', 'outra');
    await seedHolders(other.id, true);
    const { cookie, id } = await proved();

    const response = await checkNow(cookie, id);

    expect(response.status).toBe(409);
    expect(await errorOf(response)).toBe('domain.limit_full');
    expect(await row()).toMatchObject({ verified_at: null });
    expect(cloudflare.calls).toEqual([]);
    expect(await (await get(pagePath(id), cookie, 'en')).text()).toContain('slots are full');
  });
});

describe('a suspended site with a custom domain', () => {
  it('is left out of the sweep: no proof, no provider call, no failure log', async () => {
    const { id } = await activeDomain();
    await publish(id);
    await suspendSite(DB, id, 1);
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const before = providerCalls('GET');
    dns.records.clear();
    later(2 * DAY);

    await sweep();

    expect(providerCalls('GET')).toBe(before);
    expect(errors).not.toHaveBeenCalled();
    expect(await row()).toMatchObject({ state: 'active' });
    await expectRefused(id, `https://${HOST}`);
  });

  it('is refused by the visitor origin at once, even while the host key lingers', async () => {
    const { id } = await activeDomain();
    await publish(id);
    await suspendSite(DB, id, 1);

    expect(await kv()).toBe(id);
    await expectRefused(id, `https://${HOST}`);
  });

  it('is checked by the sweep again after the site is restored', async () => {
    const { id } = await activeDomain();
    await suspendSite(DB, id, 1);
    later(2 * DAY);
    await sweep();
    const before = providerCalls('GET');
    await restoreSite(DB, id);

    await sweep();

    expect(providerCalls('GET')).toBeGreaterThan(before);
  });

  it('refuses to connect a domain and to prove a pending one', async () => {
    const site = await proved();
    await suspendSite(DB, site.id, 1);

    const added = await connect(site.cookie, site.id, 'outro.loja.com.br');
    const proof = await checkNow(site.cookie, site.id);

    expect(added.status).toBe(403);
    expect(proof.status).toBe(403);
    expect(await row('outro.loja.com.br')).toBeFalsy();
    expect(await row()).toMatchObject({ state: 'pending', verified_at: null });
    expect(await kv()).toBeNull();
  });
});

describe('losing the proof', () => {
  it('demotes an active domain whose TXT record disappeared, at the daily re-check', async () => {
    await activeDomain();
    dns.records.clear();
    later(2 * DAY);

    await sweep();

    await expectDemoted();
  });

  it('keeps an active domain whose TXT record is still there', async () => {
    await activeDomain();
    later(2 * DAY);

    await sweep();

    expect(await row()).toMatchObject({ state: 'active' });
    expect(await kv()).not.toBeNull();
  });

  it('does not turn an error domain active again without a fresh proof', async () => {
    const { cookie, id } = await activeDomain();
    setProvider(HOST, 'moved', 'active');
    await checkNow(cookie, id);
    setProvider(HOST, 'active');
    dns.records.clear();

    await checkNow(cookie, id);

    expect(await row()).toMatchObject({ state: 'error' });
    expect(await kv()).toBeNull();
    await prove();
    await checkNow(cookie, id);
    expect(await row()).toMatchObject({ state: 'active' });
  });

  it('does not activate a pending domain whose proof is gone when the provider says active', async () => {
    const { cookie, id } = await connected();
    setProvider(HOST, 'active');
    dns.records.clear();

    await checkNow(cookie, id);

    expect(await row()).toMatchObject({ state: 'pending' });
    expect(await kv()).toBeNull();
  });

  it('does not demote an active domain when the DNS service is only unavailable', async () => {
    const { cookie, id } = await activeDomain();
    dns.mode = 'down';

    const response = await checkNow(cookie, id);

    expect(response.status).toBe(503);
    expect(await row()).toMatchObject({ state: 'active' });
  });
});

describe('what counts as the TXT proof', () => {
  const connectOnly = async () => {
    const { cookie, id } = await owner();
    await connect(cookie, id);
    return { cookie, id, token: (await row())?.challenge ?? '' };
  };

  it.each([
    ['one of several records', (token: string) => ['v=spf1 -all', token, 'other']],
    [
      'a value split in quoted chunks',
      (token: string) => [`"${token.slice(0, 10)}" "${token.slice(10)}"`],
    ],
    ['a quoted value', (token: string) => [`"${token}"`]],
  ])('accepts %s', async (_label, valuesOf) => {
    const { cookie, id, token } = await connectOnly();
    dns.records.set(challengeNameOf(HOST), valuesOf(token));

    await checkNow(cookie, id);

    expect(await row()).not.toMatchObject({ verified_at: null });
  });

  it('does not take a CNAME answer for the proof', async () => {
    const { cookie, id } = await connectOnly();
    dns.cnames.set(challengeNameOf(HOST), 'elsewhere.example.net');

    await checkNow(cookie, id);

    expect(await row()).toMatchObject({ verified_at: null });
  });

  it('follows a CNAME to a TXT record that holds the token', async () => {
    const { cookie, id, token } = await connectOnly();
    dns.cnames.set(challengeNameOf(HOST), 'elsewhere.example.net');
    dns.records.set('elsewhere.example.net', [token]);

    await checkNow(cookie, id);

    expect(await row()).not.toMatchObject({ verified_at: null });
  });

  it.each(['servfail', 'garbled', 'down'] as const)(
    'treats a DNS answer that is %s as unavailable',
    async (mode) => {
      const { cookie, id } = await connectOnly();
      dns.mode = mode;

      const response = await checkNow(cookie, id);

      expect(response.status).toBe(503);
      expect(await errorOf(response)).toBe('domain.unavailable');
      expect(await row()).toMatchObject({ verified_at: null });
    },
  );

  it('asks for the TXT record only, once per check', async () => {
    const { cookie, id } = await connectOnly();
    expect(dns.calls).toEqual([]);

    await checkNow(cookie, id);

    expect(dns.calls).toEqual([{ name: challengeNameOf(HOST), type: 'TXT' }]);
  });

  it('refuses at connect a hostname whose challenge name would be too long', async () => {
    const { cookie, id } = await owner();
    const label = (length: number, letter: string) => letter.repeat(length);
    const fits = `${label(63, 'a')}.${label(63, 'b')}.${label(63, 'c')}.${label(40, 'd')}.com`;
    const over = `${label(63, 'a')}.${label(63, 'b')}.${label(63, 'c')}.${label(41, 'd')}.com`;

    expect(await errorOf(await connect(cookie, id, over))).toBe('domain.invalid');
    expect((await connect(cookie, id, fits)).status).toBe(302);
  });
});

describe('leftovers at the provider', () => {
  it('clears a provider id that the provider no longer knows, and never recreates it by itself', async () => {
    await connected();
    cloudflare.hostnames.clear();
    later(11 * MINUTE);

    await sweep();
    expect(await row()).toMatchObject({ state: 'error', reason: 'provider', provider_id: null });
    later(2 * DAY);
    await sweep();

    expect(await row()).toMatchObject({ state: 'error', provider_id: null });
    expect(providerCalls('POST')).toBe(1);
  });

  it('unmaps after the row is gone, even when an activation lands during the provider call', async () => {
    const { cookie, id } = await connected();
    cloudflare.hook = async () => {
      cloudflare.hook = null;
      await SITE_HOSTS.put(`host:${HOST}`, id);
    };

    await remove(cookie, id);

    expect(await row()).toBeNull();
    expect(await kv()).toBeNull();
  });

  it('keeps the mapping of the site that holds the hostname when another row is removed', async () => {
    const { cookie, id } = await owner();
    await connect(cookie, id);
    const found = await row();
    const holder = await owner('bob@example.com', 'outra');
    await DB.prepare(
      "insert into domains (id, site_id, hostname, state, provider_id, challenge, verified_at, created_at, updated_at) values ('holder-1', ?, ?, 'active', 'cf-9', 'marea-00000000000000000000000000000002', 1, 1, 1)",
    )
      .bind(holder.id, HOST)
      .run();
    await SITE_HOSTS.put(`host:${HOST}`, holder.id);

    await act(cookie, id, { intent: 'remove', id: found?.id ?? '' });

    expect(await kv()).toBe(holder.id);
  });

  it('drops a mapping that no active domain backs when a domain is removed', async () => {
    const { cookie, id } = await connected();
    await SITE_HOSTS.put(`host:${HOST}`, 'another-site');

    await remove(cookie, id);

    expect(await kv()).toBeNull();
  });
});

describe('the hourly sweep and the outbound calls', () => {
  const unprovedRows = async (count: number) => {
    const { id } = await owner();
    for (let index = 0; index < count; index += 1) {
      const name = `w${String(index)}.example.com`;
      const token = `marea-${String(index).padStart(32, '0')}`;
      dns.records.set(challengeNameOf(name), [token]);
      cloudflare.hostnames.set(`cf-old-${String(index)}`, {
        id: `cf-old-${String(index)}`,
        hostname: name,
        status: 'pending',
        ssl: { status: 'pending_validation' },
      });
      await DB.prepare(
        "insert into domains (id, site_id, hostname, state, challenge, created_at, updated_at) values (?, ?, ?, 'pending', ?, ?, ?)",
      )
        .bind(`row-${String(index)}`, id, name, token, Date.now(), Date.now())
        .run();
    }
  };

  const provedCount = async () =>
    (
      await DB.prepare(
        'select count(*) as total from domains where verified_at is not null',
      ).first<{ total: number }>()
    )?.total;

  it('stays under 35 outbound calls in one run, even when every row needs three', async () => {
    await unprovedRows(20);
    later(11 * MINUTE);

    await sweep();

    expect(dns.calls.length + cloudflare.calls.length).toBeLessThanOrEqual(35);
    expect(await provedCount()).toBe(11);
    later(11 * MINUTE);
    await sweep();
    expect(await provedCount()).toBe(20);
  });
});

describe('tenant isolation', () => {
  it("answers 404 for another owner's site on every action and on the page", async () => {
    const theirs = await connected(HOST, 'bob@example.com', 'outra');
    const found = await row();
    const { cookie } = await owner();

    const attempts = [
      connect(cookie, theirs.id, 'novo.example.com'),
      act(cookie, theirs.id, { intent: 'check', id: found?.id ?? '' }),
      act(cookie, theirs.id, { intent: 'remove', id: found?.id ?? '' }),
    ];

    for (const response of await Promise.all(attempts)) {
      expect(response.status).toBe(404);
    }
    expect((await get(pagePath(theirs.id), cookie)).status).toBe(404);
    expect(await total()).toBe(1);
    expect(providerCalls('DELETE')).toBe(0);
  });

  it('does not reach a domain of another site through your own site path', async () => {
    const theirs = await connected(HOST, 'bob@example.com', 'outra');
    const found = await row();
    const mine = await owner();

    for (const intent of ['check', 'remove']) {
      const response = await act(mine.cookie, mine.id, { intent, id: found?.id ?? '' });
      expect(response.status).toBe(404);
    }
    expect(await row()).toMatchObject({ site_id: theirs.id });
  });

  it('keeps the page behind the sign-in', async () => {
    const { id } = await owner();

    const response = await get(pagePath(id));

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('/entrar');
    expect((await post(pagePath(id), { hostname: HOST })).status).toBe(302);
    expect(await total()).toBe(0);
  });

  it('refuses a form posted from another origin', async () => {
    const { cookie, id } = await owner();

    const response = await post(
      pagePath(id),
      { hostname: HOST },
      { cookie, origin: 'https://evil.test' },
    );

    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(await total()).toBe(0);
  });

  it('answers 404 for a site id that is not an id', async () => {
    const { cookie } = await owner();

    expect((await get(pagePath('not-an-id'), cookie)).status).toBe(404);
    expect((await connect(cookie, 'not-an-id')).status).toBe(404);
  });
});

describe('who counts as the visitor of a custom domain', () => {
  const ORIGIN_OF = `https://${HOST}`;

  it('accepts the active domain for its own site, for the check frame and for CORS', async () => {
    const { id } = await activeDomain();
    await publish(id);

    const response = await frame(id, ORIGIN_OF);

    expect(response.status).toBe(200);
    expect(await response.text()).toContain(`data-origin="${ORIGIN_OF}"`);
    const answer = await preflight(ORIGIN_OF);
    expect(answer.headers.get('access-control-allow-origin')).toBe(ORIGIN_OF);
  });

  it('still accepts the free address of the same site', async () => {
    const { id } = await activeDomain();
    await publish(id);
    await SITE_HOSTS.put('host:loja.plovatto.dev', id);

    expect((await frame(id, 'https://loja.plovatto.dev')).status).toBe(200);
  });

  it('refuses a pending domain', async () => {
    const { id } = await connected();
    await publish(id);
    await SITE_HOSTS.put(`host:${HOST}`, id);

    await expectRefused(id, ORIGIN_OF);
  });

  it('refuses a domain that went to error, even if the mapping lingers', async () => {
    const { cookie, id } = await activeDomain();
    await publish(id);
    setProvider(HOST, 'moved', 'active');
    await checkNow(cookie, id);
    await SITE_HOSTS.put(`host:${HOST}`, id);

    await expectRefused(id, ORIGIN_OF);
  });

  it('refuses a mapping that has no active domain behind it', async () => {
    const { id } = await owner();
    await publish(id);
    await SITE_HOSTS.put('host:www.nobody.com.br', id);

    expect((await frame(id, 'https://www.nobody.com.br')).status).toBe(404);
    expect((await preflight('https://www.nobody.com.br')).status).toBe(403);
  });

  it('refuses an active domain whose mapping points to another site', async () => {
    const { id } = await activeDomain();
    const other = await owner('bob@example.com', 'outra');
    await publish(id);
    await publish(other.id);
    await SITE_HOSTS.put(`host:${HOST}`, other.id);

    expect((await frame(id, ORIGIN_OF)).status).toBe(404);
    expect((await frame(other.id, ORIGIN_OF)).status).toBe(404);
  });

  it('refuses the domain of one site when asked for another site', async () => {
    const mine = await activeDomain();
    const other = await owner('bob@example.com', 'outra');
    await publish(mine.id);
    await publish(other.id);

    expect((await frame(other.id, ORIGIN_OF)).status).toBe(404);
  });

  it.each([
    ['a subdomain of it', 'https://evil.www.loja.com.br'],
    ['it as a subdomain of another host', 'https://www.loja.com.br.evil.test'],
    ['its parent domain', 'https://loja.com.br'],
    ['plain http', `${HTTP}://www.loja.com.br`],
    ['a port', 'https://www.loja.com.br:8443'],
    ['a trailing dot', 'https://www.loja.com.br.'],
    ['user info', 'https://user@www.loja.com.br'],
    ['a path', 'https://www.loja.com.br/x'],
    ['capitals', 'https://WWW.loja.com.br'],
  ])('refuses %s', async (_label, origin) => {
    const { id } = await activeDomain();
    await publish(id);

    await expectRefused(id, origin);
  });
});
