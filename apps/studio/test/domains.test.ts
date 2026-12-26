import {
  createExecutionContext,
  createScheduledController,
  waitOnExecutionContext,
} from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { challengeNameOf, DOMAIN_LIMITS } from '@marea/schema';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../workers/app.ts';
import { cloudflare, TOKEN, ZONE } from './cloudflare-fake.ts';
import { dns } from './dns-fake.ts';
import * as app from './setup.ts';

const { DB, ORIGIN, errorOf, get, post, useApp, withSetting } = app;
const { createOwnedSite: owner, postBody: send } = app;

useApp();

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

async function expectActive(siteId: string) {
  expect(await row()).toMatchObject({ state: 'active', reason: null });
  expect(await kv()).toBe(siteId);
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
    expect(dns.calls).toEqual([challengeNameOf(HOST)]);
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

  it('shows the TXT proof on the page until the domain is proved', async () => {
    const { cookie, id } = await owner();
    await connect(cookie, id);
    const token = (await row())?.challenge ?? '';

    const before = await (await get(pagePath(id), cookie, 'en')).text();
    await prove();
    await checkNow(cookie, id);
    const after = await (await get(pagePath(id), cookie, 'en')).text();

    expect(before).toContain(challengeNameOf(HOST));
    expect(before).toContain(token);
    expect(after).not.toContain(token);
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

  it('lets the other tenant claim a hostname only after the first claim is gone', async () => {
    const first = await owner();
    await connect(first.cookie, first.id);
    const second = await owner('bob@example.com', 'outra');

    expect(await errorOf(await connect(second.cookie, second.id))).toBe('domain.taken');
    const found = await row();
    await act(first.cookie, first.id, { intent: 'remove', id: found?.id ?? '' });

    expect((await connect(second.cookie, second.id)).status).toBe(302);
    expect(await row()).toMatchObject({ site_id: second.id });
    expect((await row())?.challenge).not.toBe(found?.challenge);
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

  it('refuses the 101st domain of the product and tells the page it is full', async () => {
    const other = await owner('bob@example.com', 'outra');
    for (let index = 0; index < DOMAIN_LIMITS.total; index += 1) {
      await DB.prepare(
        "insert into domains (id, site_id, hostname, state, challenge, created_at, updated_at) values (?, ?, ?, 'pending', ?, 0, 0)",
      )
        .bind(
          `id-${String(index)}`,
          other.id,
          `seed${String(index)}.example.com`,
          `marea-${String(index).padStart(32, '0')}`,
        )
        .run();
    }
    const { cookie, id } = await owner();

    const response = await connect(cookie, id);

    expect(response.status).toBe(409);
    expect(await errorOf(response)).toBe('domain.limit_full');
    expect(await total()).toBe(DOMAIN_LIMITS.total);
    expect(cloudflare.calls).toEqual([]);
    expect(await (await get(pagePath(id), cookie, 'en')).text()).toContain('slots are full');
  });

  it('refuses a hostname another site already holds, without saying whose', async () => {
    const mine = await connected();
    const theirs = await owner('bob@example.com', 'outra');

    const response = await connect(theirs.cookie, theirs.id);

    expect(response.status).toBe(409);
    expect(await errorOf(response)).toBe('domain.taken');
    expect(await row()).toMatchObject({ site_id: mine.id });
    expect(providerCalls('POST')).toBe(1);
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

    expect(await row()).toMatchObject({ state: 'error', reason: 'dns' });
    expect(await kv()).toBeNull();
  });

  it('survives a provider that is down and does nothing without credentials', async () => {
    await connected();
    later(11 * MINUTE);
    cloudflare.mode = 'down';
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await sweep();

    expect(await row()).toMatchObject({ state: 'pending' });
    expect(log).toHaveBeenCalledWith('domain check failed');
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

  it('removes a hostname the provider created even when the row never learned its id', async () => {
    const { cookie, id } = await connected();
    await DB.prepare('update domains set provider_id = null where hostname = ?').bind(HOST).run();
    const response = await remove(cookie, id);

    expect(response.status).toBe(302);
    expect(cloudflare.hostnames.size).toBe(0);
    expect(await row()).toBeNull();
  });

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
