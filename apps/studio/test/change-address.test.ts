import { suspendSite } from '@marea/db';
import { hostRedirect } from '@marea/schema';
import {
  createExecutionContext,
  createScheduledController,
  waitOnExecutionContext,
} from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { describe, expect, it, vi } from 'vitest';
import worker from '../workers/app.ts';
import * as app from './setup.ts';

const { DB, ORIGIN, signInByCode, withApp } = app;
const { createOwnedSite: owner, jsonErrorOf: errorOf, postBody: send } = app;

withApp();

const { SITE_HOSTS } = env as unknown as { SITE_HOSTS: KVNamespace };

const DAY = 24 * 60 * 60 * 1000;

const move = (id: string, cookie: string, slug = 'nova', origin = ORIGIN) =>
  send(`/editar/${id}/endereco`, cookie, JSON.stringify({ slug }), origin);

const host = (slug: string) => SITE_HOSTS.get(`host:${slug}.plovatto.dev`);

const slugOf = async (id: string) =>
  (await DB.prepare('select slug from sites where id = ?').bind(id).first<{ slug: string }>())
    ?.slug;

const kvWrites = async () =>
  (await DB.prepare('select sum(count) as total from kv_writes').first<{ total: number }>())?.total;

const today = () => new Date().toISOString().slice(0, 10);

const later = (ms: number) => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.now() + ms);
};

const userId = async () =>
  (await DB.prepare('select id from user').first<{ id: string }>())?.id ?? '';

const spendChanges = async (count: number) =>
  DB.prepare('insert into auth_limits (key, count, expires_at) values (?, ?, ?)')
    .bind(`slug:${await userId()}:${today()}`, count, Date.now() + 3_600_000)
    .run();

const runHourlyRepair = async () => {
  const context = createExecutionContext();
  worker.scheduled(createScheduledController(), env, context);
  await waitOnExecutionContext(context);
};

const silenceErrors = () => vi.spyOn(console, 'error').mockImplementation(() => undefined);

describe('changing the address', () => {
  it('maps the new address, redirects the old one for 30 days and spends two writes', async () => {
    const { cookie, id } = await owner();
    const put = vi.spyOn(SITE_HOSTS, 'put');
    const before = Date.now();

    const response = await move(id, cookie);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ slug: 'nova' });
    expect(await slugOf(id)).toBe('nova');
    expect(await host('nova')).toBe(id);
    expect(await host('loja')).toBe(hostRedirect(id, 'nova'));
    expect(put.mock.calls.map(([key]) => key)).toEqual([
      'host:nova.plovatto.dev',
      'host:loja.plovatto.dev',
    ]);
    const expiration = put.mock.calls[1]?.[2]?.expiration ?? 0;
    expect(expiration * 1000).toBeGreaterThan(before + 30 * DAY - 2000);
    expect(expiration * 1000).toBeLessThanOrEqual(Date.now() + 30 * DAY);
    expect(await kvWrites()).toBe(3);
  });

  it('refuses a suspended site, writes nothing and keeps its address mapping unset', async () => {
    const { cookie, id } = await owner();
    await suspendSite(DB, id, 1);
    const put = vi.spyOn(SITE_HOSTS, 'put');
    const spent = await kvWrites();

    for (const slug of ['nova', 'loja']) {
      const response = await move(id, cookie, slug);
      expect(response.status).toBe(403);
      expect(await errorOf(response)).toBe('site.suspended');
    }

    expect(put).not.toHaveBeenCalled();
    expect(await slugOf(id)).toBe('loja');
    expect(await kvWrites()).toBe(spent);
  });

  it('lets a site that holds a now reserved address repair it and refuses a new reserved one', async () => {
    const { cookie, id } = await owner();
    await DB.prepare('update sites set slug = ? where id = ?').bind('login', id).run();
    await DB.prepare('update site_slugs set slug = ? where site_id = ?').bind('login', id).run();

    const repaired = await move(id, cookie, 'login');
    const refused = await move(id, cookie, 'suporte');

    expect(repaired.status).toBe(200);
    expect(await host('login')).toBe(id);
    expect(refused.status).toBe(400);
    expect(await errorOf(refused)).toBe('slug.reserved');
    expect(await slugOf(id)).toBe('login');
  });

  it('answers a repeat without writing again', async () => {
    const { cookie, id } = await owner();
    await move(id, cookie);
    const put = vi.spyOn(SITE_HOSTS, 'put');

    const response = await move(id, cookie);

    expect(response.status).toBe(200);
    expect(put).not.toHaveBeenCalled();
    expect(await kvWrites()).toBe(3);
  });

  it('refuses a second change within 30 days and says how many days remain', async () => {
    const { cookie, id } = await owner();
    await move(id, cookie);
    later(DAY);

    const response = await move(id, await signInByCode(), 'terceira');

    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({
      error: 'slug.change_too_soon',
      params: { days: 29 },
    });
    expect(await slugOf(id)).toBe('nova');
    expect(await host('terceira')).toBeNull();
  });

  it('takes the old address back and points the newer one at it', async () => {
    const { cookie, id } = await owner();
    await move(id, cookie);
    later(DAY);

    expect((await move(id, await signInByCode(), 'loja')).status).toBe(200);

    expect(await host('loja')).toBe(id);
    expect(await host('nova')).toBe(hostRedirect(id, 'loja'));
    expect(await kvWrites()).toBe(5);
  });

  it('refuses an address taken by another account and writes nothing', async () => {
    const { cookie, id } = await owner();
    await owner('bia@example.com', 'ocupada');
    const put = vi.spyOn(SITE_HOSTS, 'put');

    const response = await move(id, cookie, 'ocupada');

    expect(response.status).toBe(409);
    expect(await errorOf(response)).toBe('slug.taken');
    expect(put).not.toHaveBeenCalled();
    expect(await slugOf(id)).toBe('loja');
  });

  it('refuses the address of a deleted site while it is reserved', async () => {
    const other = await owner('bia@example.com', 'apagada');
    await send(`/editar/${other.id}/apagar`, other.cookie, '{"confirm":"apagada"}');
    const { cookie, id } = await owner();

    const response = await move(id, cookie, 'apagada');

    expect(response.status).toBe(409);
    expect(await errorOf(response)).toBe('slug.taken');
  });

  it.each([
    ['Nova', 'slug.invalid'],
    ['ab', 'slug.invalid'],
    ['-nova', 'slug.invalid'],
    ['admin', 'slug.reserved'],
  ])('refuses the address %j', async (slug, error) => {
    const { cookie, id } = await owner();

    const response = await move(id, cookie, slug);

    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe(error);
    expect(await slugOf(id)).toBe('loja');
  });

  it.each([
    '',
    '{}',
    'not json',
    '{"slug":1}',
    '{"slug":"nova","extra":true}',
    `{"slug":"${'a'.repeat(1100)}"}`,
  ])('rejects the body %.30s', async (body) => {
    const { cookie, id } = await owner();

    const response = await send(`/editar/${id}/endereco`, cookie, body);

    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe('request.invalid');
  });

  it('hides the site of another account and changes nothing', async () => {
    const { id } = await owner();
    const other = await signInByCode('bia@example.com');

    const response = await move(id, other, 'alheia');

    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe('site.not_found');
    expect(await slugOf(id)).toBe('loja');
    expect(await host('alheia')).toBeNull();
    expect(await kvWrites()).toBe(1);
  });

  it('answers not found for an id that is not an id', async () => {
    const { cookie } = await owner();

    expect((await move('not-an-id', cookie)).status).toBe(404);
  });

  it('asks for a session, the same origin and a sign-in under 15 minutes old', async () => {
    const { cookie, id } = await owner();

    expect((await move(id, '')).status).toBe(302);
    expect((await move(id, cookie, 'nova', 'https://evil.test')).status).toBe(403);
    later(15 * 60_000 + 1000);
    const stale = await move(id, cookie);

    expect(stale.status).toBe(302);
    expect(stale.headers.get('location')).toBe('/entrar?reauth=1');
    expect(await slugOf(id)).toBe('loja');
  });

  it('refuses once the daily address writes are used, changing nothing', async () => {
    const { cookie, id } = await owner();
    await DB.prepare('update kv_writes set count = 799 where day = ?').bind(today()).run();

    const response = await move(id, cookie);

    expect(response.status).toBe(429);
    expect(await errorOf(response)).toBe('address.daily_limit');
    expect(await slugOf(id)).toBe('loja');
    expect(await host('loja')).toBe(id);
  });

  it('refuses once the account used its address changes of the day', async () => {
    const { cookie, id } = await owner();
    await spendChanges(5);

    const response = await move(id, cookie);

    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({
      error: 'slug.change_daily_limit',
      params: { max: 5 },
    });
    expect(await slugOf(id)).toBe('loja');
  });

  it('removes the redirect of the old address when the site is deleted', async () => {
    const { cookie, id } = await owner();
    await move(id, cookie);

    await send(`/editar/${id}/apagar`, cookie, '{"confirm":"nova"}');

    expect(await host('nova')).toBeNull();
    expect(await host('loja')).toBeNull();
  });
});

describe('changing the address: failures and retry', () => {
  it('finishes the host mapping on retry after it failed', async () => {
    const { cookie, id } = await owner();
    vi.spyOn(SITE_HOSTS, 'put').mockRejectedValueOnce(new Error('kv'));
    silenceErrors();

    const failed = await move(id, cookie, 'refeita');

    expect(failed.status).toBe(503);
    expect(await errorOf(failed)).toBe('address.incomplete');
    expect(await slugOf(id)).toBe('refeita');
    expect(await host('refeita')).toBeNull();
    expect(await host('loja')).toBe(id);

    expect((await move(id, cookie, 'refeita')).status).toBe(200);
    expect(await host('refeita')).toBe(id);
    expect(await host('loja')).toBe(hostRedirect(id, 'refeita'));
    expect(await kvWrites()).toBe(5);
  });

  it('rewrites only the key that is still wrong', async () => {
    const { cookie, id } = await owner();
    await move(id, cookie);
    await SITE_HOSTS.put('host:loja.plovatto.dev', id);
    const put = vi.spyOn(SITE_HOSTS, 'put');

    expect((await move(id, cookie)).status).toBe(200);

    expect(put.mock.calls.map(([key]) => key)).toEqual(['host:loja.plovatto.dev']);
    expect(await host('loja')).toBe(hostRedirect(id, 'nova'));
    expect(await kvWrites()).toBe(4);
  });
});

describe('old address expiry', () => {
  it('repairs the hosts after the last change of the day without spending another', async () => {
    const { cookie, id } = await owner('ana@example.com', 'quarta');
    await spendChanges(4);
    vi.spyOn(SITE_HOSTS, 'put').mockRejectedValueOnce(new Error('kv'));
    silenceErrors();

    expect((await move(id, cookie, 'quinta')).status).toBe(503);
    const retry = await move(id, cookie, 'quinta');

    expect(retry.status).toBe(200);
    expect(await host('quinta')).toBe(id);
    expect(await host('quarta')).toBe(hostRedirect(id, 'quinta'));
  });

  it('removes the old key on a repair in the last minutes of its hold', async () => {
    const { cookie, id } = await owner('ana@example.com', 'fim');
    await move(id, cookie, 'fim-novo');
    await SITE_HOSTS.put('host:fim.plovatto.dev', id);
    later(30 * DAY - 2 * 60_000);

    const response = await move(id, await signInByCode(), 'fim-novo');

    expect(response.status).toBe(200);
    expect(await host('fim')).toBeNull();
    expect(await host('fim-novo')).toBe(id);
  });

  it('turns a stale old key into an expiring redirect every hour and leaves the rest', async () => {
    const { cookie, id } = await owner('ana@example.com', 'hora');
    await move(id, cookie, 'hora-nova');
    await SITE_HOSTS.put('host:hora.plovatto.dev', id);
    const put = vi.spyOn(SITE_HOSTS, 'put');

    await runHourlyRepair();

    expect(put.mock.calls.map(([key]) => key)).toEqual(['host:hora.plovatto.dev']);
    expect(put.mock.calls[0]?.[2]?.expiration ?? 0).toBeGreaterThan((Date.now() + 29 * DAY) / 1000);
    expect(await host('hora')).toBe(hostRedirect(id, 'hora-nova'));
    expect(await kvWrites()).toBe(4);
  });

  it('restores a missing new key and removes an old one about to be released', async () => {
    const { cookie, id } = await owner('ana@example.com', 'fecha');
    await move(id, cookie, 'fecha-nova');
    await SITE_HOSTS.delete('host:fecha-nova.plovatto.dev');
    await SITE_HOSTS.put('host:fecha.plovatto.dev', id);
    later(30 * DAY - 60_000);

    await runHourlyRepair();

    expect(await host('fecha-nova')).toBe(id);
    expect(await host('fecha')).toBeNull();
  });

  it('stops when the host writes of the day are used', async () => {
    const { cookie, id } = await owner('ana@example.com', 'teto');
    await move(id, cookie, 'teto-novo');
    await SITE_HOSTS.put('host:teto.plovatto.dev', id);
    await DB.prepare('update kv_writes set count = 800 where day = ?').bind(today()).run();

    await runHourlyRepair();

    expect(await host('teto')).toBe(id);
  });
});
