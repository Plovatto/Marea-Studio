import { suspendSite } from '@marea/db';
import { env } from 'cloudflare:workers';
import { describe, expect, it, vi } from 'vitest';
import * as app from './setup.ts';
import { later } from './shared-kit.ts';

const { DB, ORIGIN, get, post, seedSubscriber, signInByCode, withApp } = app;
const { createOwnedSite: owner, jsonErrorOf: errorOf, postBody: send } = app;

withApp();

const { BUCKET, IMAGES, SITE_HOSTS } = env as unknown as {
  BUCKET: R2Bucket;
  IMAGES: R2Bucket;
  SITE_HOSTS: KVNamespace;
};

const DAY = 24 * 60 * 60 * 1000;

const publish = (id: string, cookie: string) => send(`/editar/${id}/publicar`, cookie, '{"rev":1}');

const remove = (id: string, cookie: string, body = '{"confirm":"loja"}', origin = ORIGIN) =>
  send(`/editar/${id}/apagar`, cookie, body, origin);

const keysOf = async (prefix: string) =>
  (await BUCKET.list({ prefix })).objects
    .map((object) => object.key)
    .sort((a, b) => a.localeCompare(b));

const publicKeysOf = async (prefix: string) =>
  (await IMAGES.list({ prefix })).objects.map((object) => object.key);

const rows = async (table: string) =>
  (await DB.prepare(`select count(*) as total from ${table}`).first<{ total: number }>())?.total;

const idOf = async (slug: string) =>
  (await DB.prepare('select id from sites where slug = ?').bind(slug).first<{ id: string }>())
    ?.id ?? '';

const goneBeforeUpload = (id: string) => {
  const put = BUCKET.put.bind(BUCKET);
  vi.spyOn(BUCKET, 'put').mockImplementation(async (...args: Parameters<R2Bucket['put']>) => {
    await DB.prepare('delete from sites where id = ?').bind(id).run();
    return put(...args);
  });
};

const silenceErrors = () => vi.spyOn(console, 'error').mockImplementation(() => undefined);

describe('deleting a site', () => {
  it('refuses a suspended site and keeps its rows and files', async () => {
    const { cookie, id } = await owner();
    await publish(id, cookie);
    await suspendSite(DB, id, 1);

    for (const confirm of ['loja', 'other']) {
      const response = await remove(id, cookie, JSON.stringify({ confirm }));
      expect(response.status).toBe(403);
      expect(await errorOf(response)).toBe('site.suspended');
    }

    expect(await rows('sites')).toBe(1);
    expect(await rows('deleted_slugs')).toBe(0);
    expect(await keysOf(`sites/${id}/`)).not.toEqual([]);
  });

  it('removes every stored object, the host mapping and the rows, and reserves the address', async () => {
    const { cookie, id } = await owner();
    await publish(id, cookie);
    await BUCKET.put(`sites/${id}/img/photo.webp`, 'x');
    await IMAGES.put(`sites/${id}/pub/${'a'.repeat(24)}.webp`, 'x');
    await IMAGES.put(`sites/${id}extra/pub/${'b'.repeat(24)}.webp`, 'x');
    const del = vi.spyOn(SITE_HOSTS, 'delete');

    const response = await remove(id, cookie);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ deleted: true });
    expect(await keysOf(`sites/${id}/`)).toEqual([]);
    expect(await publicKeysOf(`sites/${id}/`)).toEqual([]);
    expect(await publicKeysOf(`sites/${id}extra/`)).toHaveLength(1);
    expect(await SITE_HOSTS.get('host:loja.plovatto.dev')).toBeNull();
    expect(del).toHaveBeenCalledTimes(1);
    for (const table of ['sites', 'site_drafts', 'site_versions', 'site_slugs']) {
      expect(await rows(table), table).toBe(0);
    }
    expect(await DB.prepare('select slug, site_id from deleted_slugs').all()).toMatchObject({
      results: [{ slug: 'loja', site_id: id }],
    });
  });

  it('never touches the objects, rows or host of another site', async () => {
    const { cookie, id } = await owner();
    await post('/?index', { name: 'Outra', slug: 'outra' }, { cookie });
    const other = await idOf('outra');
    await publish(id, cookie);
    await publish(other, cookie);
    await BUCKET.put(`sites/${id}extra/img/keep.webp`, 'x');
    const kept = await keysOf(`sites/${other}/`);

    expect((await remove(id, cookie)).status).toBe(200);

    expect(await keysOf(`sites/${other}/`)).toEqual(kept);
    expect(kept.length).toBeGreaterThan(0);
    expect(await keysOf(`sites/${id}extra/`)).toHaveLength(1);
    expect(await SITE_HOSTS.get('host:outra.plovatto.dev')).toBe(other);
    expect(await rows('sites')).toBe(1);
    expect(await rows('site_drafts')).toBe(1);
  });

  it('empties a site with more objects than one list page', async () => {
    const { cookie, id } = await owner();
    const keys = Array.from(
      { length: 1005 },
      (_, index) => `sites/${id}/img/${String(index)}.webp`,
    );
    for (let start = 0; start < keys.length; start += 200) {
      await Promise.all(keys.slice(start, start + 200).map((key) => BUCKET.put(key, 'x')));
    }

    const response = await remove(id, cookie);

    expect(response.status).toBe(200);
    expect(await keysOf(`sites/${id}/`)).toEqual([]);
  });

  it('answers that more remains, changes nothing else and finishes on the next request', async () => {
    const { cookie, id } = await owner();
    await publish(id, cookie);
    const del = vi.spyOn(SITE_HOSTS, 'delete');
    const list = vi.spyOn(BUCKET, 'list').mockResolvedValue({
      objects: [{ key: `sites/${id}/v9/site.json` }],
      truncated: true,
    } as never);

    const unfinished = await remove(id, cookie);

    expect(unfinished.status).toBe(202);
    expect(await unfinished.json()).toEqual({ deleted: false });
    expect(list).toHaveBeenCalledTimes(6);
    expect(del).not.toHaveBeenCalled();
    expect(await rows('sites')).toBe(1);
    list.mockRestore();
    expect((await remove(id, cookie)).status).toBe(200);
    expect(await rows('sites')).toBe(0);
  });

  it('leaves a host key that points to another site alone', async () => {
    const { cookie, id } = await owner();
    await DB.prepare(
      "insert into site_slugs (slug, site_id, kind, released_at) values ('old', ?, 'previous', 1)",
    )
      .bind(id)
      .run();
    await SITE_HOSTS.put('host:old.plovatto.dev', 'someone-else');
    await SITE_HOSTS.put('host:loja.plovatto.dev', 'taken-over');

    expect((await remove(id, cookie)).status).toBe(200);

    expect(await SITE_HOSTS.get('host:old.plovatto.dev')).toBe('someone-else');
    expect(await SITE_HOSTS.get('host:loja.plovatto.dev')).toBe('taken-over');
  });

  it('discards what a publication uploaded while the site was being deleted', async () => {
    const { cookie, id } = await owner();
    goneBeforeUpload(id);
    silenceErrors();

    const response = await publish(id, cookie);

    expect(response.status).toBe(404);
    expect(await keysOf(`sites/${id}/`)).toEqual([]);
  });

  it('repeats without error, effect or a second host deletion', async () => {
    const { cookie, id } = await owner();
    await remove(id, cookie);
    const del = vi.spyOn(SITE_HOSTS, 'delete');
    const list = vi.spyOn(BUCKET, 'list');

    const again = await remove(id, cookie, '{"confirm":"whatever"}');

    expect(again.status).toBe(200);
    expect(await again.json()).toEqual({ deleted: true });
    expect(del).not.toHaveBeenCalled();
    expect(list).toHaveBeenCalledTimes(1);
    expect(await rows('deleted_slugs')).toBe(1);
  });

  it('sweeps again after the database step, also on a repeat', async () => {
    const { cookie, id } = await owner();
    const list = BUCKET.list.bind(BUCKET);
    vi.spyOn(BUCKET, 'list').mockImplementationOnce(async (options) => {
      const result = await list(options);
      await BUCKET.put(`sites/${id}/published.json`, 'late');
      return result;
    });

    expect((await remove(id, cookie)).status).toBe(200);
    expect(await keysOf(`sites/${id}/`)).toEqual([]);

    await BUCKET.put(`sites/${id}/v9/site.json`, 'stray');
    expect((await remove(id, cookie)).status).toBe(200);
    expect(await keysOf(`sites/${id}/`)).toEqual([]);
  });

  it('discards a same-content publication that lands after the site is gone', async () => {
    const { cookie, id } = await owner();
    await publish(id, cookie);
    await BUCKET.delete(`sites/${id}/published.json`);
    goneBeforeUpload(id);
    silenceErrors();

    const response = await publish(id, cookie);

    expect(response.status).toBe(404);
    expect(await BUCKET.head(`sites/${id}/published.json`)).toBeNull();
  });
});

describe('deleting a site: refusals', () => {
  it('hides the site of another account and deletes nothing', async () => {
    const { cookie, id } = await owner();
    await publish(id, cookie);
    const other = await signInByCode('bia@example.com');
    const del = vi.spyOn(BUCKET, 'delete');

    const response = await remove(id, other);

    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe('site.not_found');
    expect(del).not.toHaveBeenCalled();
    expect(await keysOf(`sites/${id}/`)).not.toEqual([]);
    expect(await SITE_HOSTS.get('host:loja.plovatto.dev')).toBe(id);
    expect(await rows('sites')).toBe(1);
  });

  it('does not let another account repeat a finished deletion either', async () => {
    const { cookie, id } = await owner();
    await remove(id, cookie);
    const other = await signInByCode('bia@example.com');

    expect((await remove(id, other)).status).toBe(404);
  });

  it('asks for a session, the same origin and a sign-in under 15 minutes old', async () => {
    const { cookie, id } = await owner();

    expect((await remove(id, '')).status).toBe(302);
    expect((await remove(id, cookie, '{"confirm":"loja"}', 'https://evil.test')).status).toBe(403);
    later(15 * 60_000 + 1000);
    const stale = await remove(id, cookie);

    expect(stale.status).toBe(302);
    expect(stale.headers.get('location')).toBe('/entrar?reauth=1');
    expect(await rows('sites')).toBe(1);
  });

  it.each(['loja2', '', '   ', 'plovatto.dev'])(
    'refuses the confirmation %j and deletes nothing',
    async (typed) => {
      const { cookie, id } = await owner();
      await publish(id, cookie);

      const response = await remove(id, cookie, JSON.stringify({ confirm: typed }));

      expect(response.status).toBe(400);
      expect(await errorOf(response)).toBe('delete.confirmation_mismatch');
      expect(await keysOf(`sites/${id}/`)).not.toEqual([]);
      expect(await rows('sites')).toBe(1);
    },
  );

  it('accepts the address and the site name as confirmation', async () => {
    const first = await owner();
    expect((await remove(first.id, first.cookie, '{"confirm":"Loja.plovatto.dev"}')).status).toBe(
      200,
    );
    const second = await owner('bia@example.com', 'bia');
    expect((await remove(second.id, second.cookie, '{"confirm":" LOJA "}')).status).toBe(200);
  });

  it.each([
    '',
    '{}',
    'not json',
    '{"confirm":1}',
    '{"confirm":"loja","extra":true}',
    `{"confirm":"${'a'.repeat(1100)}"}`,
  ])('rejects the body %.30s', async (body) => {
    const { cookie, id } = await owner();

    const response = await remove(id, cookie, body);

    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe('request.invalid');
    expect(await rows('sites')).toBe(1);
  });

  it('answers not found for an id that is not an id', async () => {
    const { cookie } = await owner();

    const response = await remove('not-an-id', cookie);

    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe('site.not_found');
  });

  it('refuses once the daily cap of the account is used', async () => {
    const { cookie, id } = await owner();
    const user = (await DB.prepare('select id from user').first<{ id: string }>())?.id ?? '';
    const day = new Date().toISOString().slice(0, 10);
    await DB.prepare('insert into auth_limits (key, count, expires_at) values (?, 20, ?)')
      .bind(`delete:${user}:${day}`, Date.now() + 3_600_000)
      .run();

    const response = await remove(id, cookie);

    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: 'delete.daily_limit', params: { max: 20 } });
    expect(await rows('sites')).toBe(1);
  });
});

describe('deleting a site with live subscribers', () => {
  const SECOND = '01890000-0000-7000-8000-0000000000a2';
  const THIRD = '01890000-0000-7000-8000-0000000000a3';
  const CANCELED = '01890000-0000-7000-8000-0000000000a4';

  const seedMixed = async (id: string) => {
    await seedSubscriber(id, 'active');
    await seedSubscriber(id, 'past_due', SECOND, 'sub_2');
    await seedSubscriber(id, 'pending', THIRD, 'sub_3');
    await seedSubscriber(id, 'canceled', CANCELED, 'sub_4');
  };

  it.each(['{"confirm":"loja"}', '{"confirm":"loja","acknowledgeSubscribers":false}'])(
    'refuses %s, counts the open subscribers and changes nothing',
    async (body) => {
      const { cookie, id } = await owner();
      await publish(id, cookie);
      await seedMixed(id);

      const response = await remove(id, cookie, body);

      expect(response.status).toBe(409);
      expect(await response.json()).toEqual({
        error: 'delete.live_subscribers',
        params: { count: 3 },
      });
      expect(await rows('sites')).toBe(1);
      expect(await rows('subscribers')).toBe(4);
      expect(await rows('deleted_slugs')).toBe(0);
      expect(await keysOf(`sites/${id}/`)).not.toEqual([]);
    },
  );

  it('does not spend the daily deletion allowance on a refused attempt', async () => {
    const { cookie, id } = await owner();
    await seedMixed(id);
    for (let attempt = 0; attempt < 25; attempt += 1) {
      expect((await remove(id, cookie)).status).toBe(409);
    }

    const accepted = await remove(id, cookie, '{"confirm":"loja","acknowledgeSubscribers":true}');

    expect(accepted.status).toBe(200);
  });

  it('deletes once the owner acknowledges, with the subscribers rows', async () => {
    const { cookie, id } = await owner();
    await publish(id, cookie);
    await seedMixed(id);

    const response = await remove(id, cookie, '{"confirm":"loja","acknowledgeSubscribers":true}');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ deleted: true });
    expect(await rows('sites')).toBe(0);
    expect(await rows('subscribers')).toBe(0);
    expect(await keysOf(`sites/${id}/`)).toEqual([]);
  });

  it('deletes without a warning when every subscriber is canceled', async () => {
    const { cookie, id } = await owner();
    await seedSubscriber(id, 'canceled', CANCELED, 'sub_4');

    expect((await remove(id, cookie)).status).toBe(200);
    expect(await rows('sites')).toBe(0);
  });

  it('still asks for the typed confirmation first', async () => {
    const { cookie, id } = await owner();
    await seedMixed(id);

    const response = await remove(id, cookie, '{"confirm":"other"}');

    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe('delete.confirmation_mismatch');
  });

  it('answers not found, never the warning, for the site of another account', async () => {
    const { id } = await owner();
    await seedMixed(id);
    const other = await signInByCode('bia@example.com');

    const response = await remove(id, other);

    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe('site.not_found');
    expect(await rows('sites')).toBe(1);
  });

  it.each(['"yes"', '1', 'null'])('rejects acknowledgeSubscribers %s', async (value) => {
    const { cookie, id } = await owner();
    await seedMixed(id);

    const response = await remove(
      id,
      cookie,
      `{"confirm":"loja","acknowledgeSubscribers":${value}}`,
    );

    expect(response.status).toBe(400);
    expect(await rows('sites')).toBe(1);
  });
});

describe('deleting a site: failures and retry', () => {
  it('finishes on retry after the object storage failed', async () => {
    const { cookie, id } = await owner();
    await publish(id, cookie);
    vi.spyOn(BUCKET, 'delete').mockRejectedValueOnce(new Error('r2'));
    silenceErrors();

    const failed = await remove(id, cookie);

    expect(failed.status).toBe(500);
    expect(await errorOf(failed)).toBe('error.unexpected');
    expect(await rows('sites')).toBe(1);
    expect(await SITE_HOSTS.get('host:loja.plovatto.dev')).toBe(id);
    expect((await remove(id, cookie)).status).toBe(200);
    expect(await keysOf(`sites/${id}/`)).toEqual([]);
    expect(await rows('sites')).toBe(0);
  });

  it('finishes the host mapping on retry after it failed once the site was gone', async () => {
    const { cookie, id } = await owner();
    await publish(id, cookie);
    vi.spyOn(SITE_HOSTS, 'delete').mockRejectedValueOnce(new Error('kv'));
    silenceErrors();

    const failed = await remove(id, cookie);

    expect(failed.status).toBe(500);
    expect(await keysOf(`sites/${id}/`)).toEqual([]);
    expect(await rows('sites')).toBe(0);
    expect(await rows('deleted_slugs')).toBe(1);
    expect(await SITE_HOSTS.get('host:loja.plovatto.dev')).toBe(id);
    expect((await remove(id, cookie)).status).toBe(200);
    expect(await SITE_HOSTS.get('host:loja.plovatto.dev')).toBeNull();
  });

  it('finishes on retry after the database failed, leaving nothing half deleted', async () => {
    const { cookie, id } = await owner();
    await publish(id, cookie);
    await DB.prepare(
      "create trigger block_delete before delete on sites begin select raise(abort, 'blocked'); end",
    ).run();
    silenceErrors();

    const failed = await remove(id, cookie);
    await DB.prepare('drop trigger block_delete').run();

    expect(failed.status).toBe(500);
    expect(await rows('sites')).toBe(1);
    expect(await rows('site_drafts')).toBe(1);
    expect(await rows('site_versions')).toBe(1);
    expect(await rows('deleted_slugs')).toBe(0);
    expect(await SITE_HOSTS.get('host:loja.plovatto.dev')).toBe(id);
    expect((await remove(id, cookie)).status).toBe(200);
    expect(await rows('sites')).toBe(0);
    expect(await rows('deleted_slugs')).toBe(1);
    expect(await SITE_HOSTS.get('host:loja.plovatto.dev')).toBeNull();
  });
});

describe('address reservation after deleting', () => {
  const create = async (cookie: string, slug: string) => {
    const response = await post('/?index', { name: 'Nova', slug }, { cookie });
    return { response, text: await response.text() };
  };

  it('keeps the address taken for 14 days and frees it after 15', async () => {
    const { cookie, id } = await owner();
    await remove(id, cookie);

    later(14 * DAY);
    const blocked = await create(cookie, 'loja');
    expect(blocked.response.status).toBe(409);
    expect(blocked.text).toContain('slug.taken');
    expect(await rows('sites')).toBe(0);

    later(15 * DAY);
    const allowed = await create(cookie, 'loja');
    expect(allowed.response.status).toBe(302);
    expect(await rows('sites')).toBe(1);
  });

  it('shows the address as taken in the availability check', async () => {
    const { cookie, id } = await owner();
    await remove(id, cookie);

    const html = await (await get('/endereco.data?slug=loja', cookie)).text();

    expect(html).toContain('slug.taken');
  });
});
