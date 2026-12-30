import { describe, expect, it, vi } from 'vitest';
import { asaasStatus, resolveAsaasKey } from '../app/apps/asaas.server.ts';
import {
  createOwnedSite as owner,
  DB,
  errorOf,
  get,
  outside,
  post,
  signInByCode,
  withApp,
  userId,
  withSetting,
} from './setup.ts';

withApp();

const KEY = `asaas_${'a'.repeat(30)}Z9x2`;
const OTHER_KEY = `asaas_${'b'.repeat(30)}Q7r1`;

const pathOf = (siteId: string) => `/editar/${siteId}/asaas`;

const connect = (cookie: string, siteId: string, apiKey: string, environment = 'sandbox') =>
  post(pathOf(siteId), { apiKey, environment }, { cookie });

const stored = () =>
  DB.prepare('select site_id, environment, ciphertext, last4 from app_secrets').all<{
    site_id: string;
    environment: string;
    ciphertext: string;
    last4: string;
  }>();

describe('own Asaas account', () => {
  it('tests the key on the chosen environment, stores it sealed and shows only the last 4', async () => {
    const { cookie, id } = await owner();

    const response = await connect(cookie, id, ` ${KEY} `, 'production');

    expect(response.status).toBe(302);
    expect(outside.asaasCalls).toMatchObject([
      { host: 'api.asaas.com', key: KEY, path: '/v3/finance/balance', method: 'GET' },
    ]);
    const { results } = await stored();
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ site_id: id, environment: 'production', last4: 'Z9x2' });
    expect(results[0]?.ciphertext).not.toContain(KEY);
    expect(results[0]?.ciphertext).not.toContain('a'.repeat(30));
    const page = await (await get(pathOf(id), cookie)).text();
    expect(page).toContain('…Z9x2');
    expect(page).not.toContain(KEY);
    expect(page).not.toContain(results[0]?.ciphertext ?? 'x');
  });

  it('tells sandbox from production', async () => {
    const { cookie, id } = await owner();

    await connect(cookie, id, KEY, 'sandbox');

    expect(outside.asaasCalls.map((call) => call.host)).toEqual(['api-sandbox.asaas.com']);
    expect((await stored()).results[0]?.environment).toBe('sandbox');
    const page = await (await get(pathOf(id), cookie)).text();
    expect(page).toContain('Sandbox (test, no real money)');
  });

  it('refuses a malformed key or an unknown environment without calling Asaas', async () => {
    const { cookie, id } = await owner();

    for (const bad of ['', 'short', `${KEY} x`, `${KEY}é`]) {
      const response = await connect(cookie, id, bad);
      expect(response.status).toBe(400);
      expect(await errorOf(response)).toBe('asaas.key_rejected');
    }
    const unknown = await connect(cookie, id, KEY, 'staging');
    expect(unknown.status).toBe(400);
    expect(await errorOf(unknown)).toBe('request.invalid');
    const tooLong = await connect(cookie, id, 'x'.repeat(400));
    expect(await errorOf(tooLong)).toBe('request.invalid');
    expect(outside.asaasCalls).toEqual([]);
    expect((await stored()).results).toEqual([]);
  });

  it('refuses a key Asaas rejects and tells when Asaas is unavailable', async () => {
    const { cookie, id } = await owner();

    outside.asaas = 'invalid';
    const rejected = await connect(cookie, id, KEY);
    expect(rejected.status).toBe(400);
    expect(await errorOf(rejected)).toBe('asaas.key_rejected');

    outside.asaas = 'down';
    expect(await errorOf(await connect(cookie, id, KEY))).toBe('asaas.unavailable');
    expect((await stored()).results).toEqual([]);
  });

  it('never repeats the key in a response, even a failed one', async () => {
    const { cookie, id } = await owner();
    outside.asaas = 'invalid';

    const body = await (await connect(cookie, id, KEY)).text();

    expect(body).not.toContain(KEY);
  });

  it('replaces the key in place, can change the environment and removes it twice without harm', async () => {
    const { cookie, id } = await owner();
    await connect(cookie, id, KEY, 'sandbox');

    await connect(cookie, id, OTHER_KEY, 'production');
    const { results } = await stored();
    expect(results.map((row) => [row.last4, row.environment])).toEqual([['Q7r1', 'production']]);

    expect((await post(pathOf(id), { intent: 'remove' }, { cookie })).status).toBe(302);
    expect((await post(pathOf(id), { intent: 'remove' }, { cookie })).status).toBe(302);
    expect((await stored()).results).toEqual([]);
  });

  it('keeps the old key when a replacement is refused', async () => {
    const { cookie, id } = await owner();
    await connect(cookie, id, KEY);

    outside.asaas = 'invalid';
    await connect(cookie, id, OTHER_KEY);

    expect((await stored()).results.map((row) => row.last4)).toEqual(['Z9x2']);
  });

  it('needs a recent sign-in to connect or remove', async () => {
    const { cookie, id } = await owner();
    await connect(cookie, id, KEY);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 16 * 60_000);

    const connectAgain = await connect(cookie, id, OTHER_KEY);
    const remove = await post(pathOf(id), { intent: 'remove' }, { cookie });

    expect(connectAgain.headers.get('location')).toBe('/entrar?reauth=1');
    expect(remove.headers.get('location')).toBe('/entrar?reauth=1');
    expect((await stored()).results.map((row) => row.last4)).toEqual(['Z9x2']);
  });

  it('refuses a post from another origin and a visitor without session', async () => {
    const { cookie, id } = await owner();

    const foreign = await post(
      pathOf(id),
      { apiKey: KEY, environment: 'sandbox' },
      { cookie, origin: 'https://evil.test' },
    );
    expect(foreign.status).toBeGreaterThanOrEqual(400);
    const anonymous = await post(pathOf(id), { apiKey: KEY, environment: 'sandbox' });
    expect(anonymous.headers.get('location')).toBe('/entrar');
    expect((await get(pathOf(id))).headers.get('location')).toBe('/entrar');
    expect(outside.asaasCalls).toEqual([]);
    expect((await stored()).results).toEqual([]);
  });

  it('answers not found for a site of another account or an unknown id, and never calls Asaas', async () => {
    const ana = await owner('ana@example.com', 'loja');
    await connect(ana.cookie, ana.id, KEY);
    const bia = await signInByCode('bia@example.com');
    outside.asaasCalls.length = 0;

    expect((await connect(bia, ana.id, OTHER_KEY)).status).toBe(404);
    expect((await post(pathOf(ana.id), { intent: 'remove' }, { cookie: bia })).status).toBe(404);
    expect((await get(pathOf(ana.id), bia)).status).toBe(404);
    expect((await connect(bia, 'not-an-id', OTHER_KEY)).status).toBe(404);
    expect(outside.asaasCalls).toEqual([]);
    expect((await stored()).results.map((row) => row.last4)).toEqual(['Z9x2']);
    expect(await asaasStatus(await userId('ana@example.com'), ana.id)).toEqual({
      siteId: ana.id,
      connected: true,
      last4: 'Z9x2',
      environment: 'sandbox',
    });
  });

  it('opens the key only for its own site, and not a copied ciphertext', async () => {
    const first = await owner('ana@example.com', 'loja');
    await connect(first.cookie, first.id, KEY);
    const ana = await userId('ana@example.com');
    await post('/?index', { name: 'Outra', slug: 'outra' }, { cookie: first.cookie });
    const second = await DB.prepare('select id from sites where slug = ?')
      .bind('outra')
      .first<{ id: string }>();
    await DB.prepare(
      'insert into app_secrets (site_id, app_id, environment, ciphertext, last4, created_at, updated_at) select ?, app_id, environment, ciphertext, last4, 1, 1 from app_secrets where site_id = ?',
    )
      .bind(second?.id, first.id)
      .run();

    expect(await resolveAsaasKey(ana, first.id)).toEqual({ apiKey: KEY, environment: 'sandbox' });
    expect(await resolveAsaasKey(ana, second?.id ?? '')).toBeNull();
  });

  it('refuses to connect when the master key is missing or malformed', async () => {
    const { cookie, id } = await owner();

    for (const value of ['', 'not-a-key']) {
      await withSetting('MASTER_ENCRYPTION_KEY', value, async () => {
        expect(await errorOf(await connect(cookie, id, KEY))).toBe('asaas.unavailable');
      });
    }
    expect(outside.asaasCalls).toEqual([]);
    expect((await stored()).results).toEqual([]);
  });

  it('stops after ten attempts an hour without calling Asaas', async () => {
    const { cookie, id } = await owner();
    for (let attempt = 1; attempt <= 10; attempt += 1) await connect(cookie, id, KEY);
    outside.asaasCalls.length = 0;

    const refused = await connect(cookie, id, KEY);

    expect(refused.status).toBe(429);
    expect(await errorOf(refused)).toBe('request.rate_limited');
    expect(outside.asaasCalls).toHaveLength(0);
  });

  it('is removed together with its site', async () => {
    const { cookie, id } = await owner();
    await connect(cookie, id, KEY);

    await DB.prepare('delete from sites where id = ?').bind(id).run();

    expect((await stored()).results).toEqual([]);
  });
});
