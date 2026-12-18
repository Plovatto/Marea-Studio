import { hostRedirect } from '@marea/schema';
import { env } from 'cloudflare:workers';
import { describe, expect, it, vi } from 'vitest';
import * as app from './setup.ts';

const { DB, ORIGIN, signInByCode, useApp } = app;
const { createOwnedSite: owner, jsonErrorOf: errorOf, postBody: send } = app;

useApp();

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
    const user = (await DB.prepare('select id from user').first<{ id: string }>())?.id ?? '';
    await DB.prepare('insert into auth_limits (key, count, expires_at) values (?, 5, ?)')
      .bind(`slug:${user}:${today()}`, Date.now() + 3_600_000)
      .run();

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
