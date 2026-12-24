import { env } from 'cloudflare:workers';
import { describe, expect, it, vi } from 'vitest';
import { createSection } from '../app/lib/sections.ts';
import { defaultSite } from '../app/sites/default-site.ts';
import {
  createOwnedSite as owner,
  DB,
  get,
  jsonErrorOf as errorOf,
  ORIGIN,
  post,
  postBody as send,
  signInByCode,
  useApp,
} from './setup.ts';
import { testimonialsWith } from './testimonials.ts';

useApp();

const { BUCKET, SITE_HOSTS } = env as unknown as { BUCKET: R2Bucket; SITE_HOSTS: KVNamespace };

const site = defaultSite('Loja', 'en');
const hidden = { ...site, sections: site.sections.map((entry) => ({ ...entry, hidden: true })) };
const onlyContact = {
  ...hidden,
  sections: [...hidden.sections, createSection('contact', 'contactsec1', 'en')],
};
const renamed = { ...site, meta: { ...site.meta, title: 'Outra loja' } };

const publish = (id: string, cookie: string, body = '{"rev":1}', origin = ORIGIN) =>
  send(`/editar/${id}/publicar`, cookie, body, origin);

const save = (id: string, cookie: string, value: unknown, rev: number) =>
  send(`/editar/${id}/rascunho`, cookie, JSON.stringify({ rev, site: value }));

const published = async (id: string) =>
  (await BUCKET.get(`sites/${id}/published.json`))?.json<typeof site>();

const versions = async () =>
  (await DB.prepare('select version, state from site_versions order by version').all()).results;

const later = () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.now() + 31_000);
};

describe('publishing', () => {
  it('writes the version and the published copy without touching KV', async () => {
    const { cookie, id } = await owner();
    const put = vi.spyOn(SITE_HOSTS, 'put');

    const response = await publish(id, cookie);

    expect(response.status).toBe(200);
    expect(await published(id)).toEqual(site);
    expect(await BUCKET.head(`sites/${id}/v1/site.json`)).not.toBeNull();
    expect(await versions()).toEqual([{ version: 1, state: 'live' }]);
    expect(put).not.toHaveBeenCalled();
  });

  it('writes and counts nothing when the content did not change', async () => {
    const { cookie, id } = await owner();
    await publish(id, cookie);
    await save(id, cookie, renamed, 1);
    await save(id, cookie, site, 2);
    const put = vi.spyOn(BUCKET, 'put');

    const response = await publish(id, cookie, '{"rev":3}');

    expect(response.status).toBe(200);
    expect(put).not.toHaveBeenCalled();
    expect(await versions()).toHaveLength(1);
  });

  it('waits out the cooldown before the next version', async () => {
    const { cookie, id } = await owner();
    await publish(id, cookie);
    await save(id, cookie, renamed, 1);

    const early = await publish(id, cookie, '{"rev":2}');
    expect(early.status).toBe(429);
    expect(await errorOf(early)).toBe('publish.too_soon');
    expect(await published(id)).toEqual(site);
    later();

    expect((await publish(id, cookie, '{"rev":2}')).status).toBe(200);
    expect(await published(id)).toEqual(renamed);
  });

  it('keeps the version pending when storage fails and finishes on retry', async () => {
    const { cookie, id } = await owner();
    vi.spyOn(BUCKET, 'put').mockRejectedValueOnce(new Error('r2'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const failed = await publish(id, cookie);

    expect(failed.status).toBe(500);
    expect(await versions()).toEqual([{ version: 1, state: 'pending' }]);
    expect((await publish(id, cookie)).status).toBe(200);
    expect(await versions()).toEqual([{ version: 1, state: 'live' }]);
  });

  it('refuses a stale rev', async () => {
    const { cookie, id } = await owner();
    await save(id, cookie, renamed, 1);

    const response = await publish(id, cookie);

    expect(response.status).toBe(409);
    expect(await errorOf(response)).toBe('draft.conflict');
    expect(await versions()).toEqual([]);
  });

  it.each([
    ['every section hidden', hidden],
    ['a contact form as the only visible section, which is not published yet', onlyContact],
  ])('refuses a site with %s', async (_name, draft) => {
    const { cookie, id } = await owner();
    await save(id, cookie, draft, 1);

    const response = await publish(id, cookie, '{"rev":2}');

    expect(response.status).toBe(422);
    expect(await errorOf(response)).toBe('publish.no_visible_section');
    expect(await versions()).toEqual([]);
  });

  it('saves but does not publish a font that lacks the letters of the site', async () => {
    const { cookie, id } = await owner();
    const polish = {
      ...site,
      i18n: { ...site.i18n, main: 'pl', enabled: ['pl'] },
      theme: { ...site.theme, fontHeading: 'Prata' },
    };

    expect((await save(id, cookie, polish, 1)).status).toBe(200);
    const response = await publish(id, cookie, '{"rev":2}');

    expect(response.status).toBe(422);
    expect(await errorOf(response)).toBe('publish.font_missing_glyphs');
    expect(await versions()).toEqual([]);
  });

  it.each(['{', '{"rev":0}', '{"rev":1,"extra":true}', `{"rev":1${' '.repeat(100)}}`])(
    'refuses the body %s',
    async (body) => {
      const { cookie, id } = await owner();

      const response = await publish(id, cookie, body);

      expect(response.status).toBe(400);
      expect(await errorOf(response)).toBe('request.invalid');
    },
  );

  it.each([
    ['an image', (foreign: string) => ({ ...site, meta: { ...site.meta, ogImage: foreign } })],
    [
      'a testimonial photo',
      (foreign: string) => ({ ...site, sections: [...site.sections, testimonialsWith(foreign)] }),
    ],
  ])('refuses to save or publish %s from another site', async (_case, stealing) => {
    const { cookie, id } = await owner();
    const foreign = `sites/${id.replace(/.$/, id.endsWith('0') ? '1' : '0')}/img/abcdefghij12.webp`;
    const stolen = stealing(foreign);

    const saved = await save(id, cookie, stolen, 1);
    await DB.prepare('update site_drafts set json = ? where site_id = ?')
      .bind(JSON.stringify(stolen), id)
      .run();
    const response = await publish(id, cookie);

    expect(saved.status).toBe(400);
    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe('request.invalid');
    expect(await versions()).toEqual([]);
    expect(await published(id)).toBeUndefined();
  });

  it('answers not found to a site id that is not an id', async () => {
    const { cookie } = await owner();

    for (const bad of ['x', 'not-an-id', '0190b1c2-d3e4-4f50-8a6b-7c8d9e0f1a2b']) {
      const response = await publish(bad, cookie);
      expect(response.status).toBe(404);
      expect(await errorOf(response)).toBe('site.not_found');
      expect((await save(bad, cookie, site, 1)).status).toBe(404);
      expect((await get(`/editar/${bad}`, cookie)).status).toBe(404);
    }
  });

  it('hides the site from another account and needs a session and the same origin', async () => {
    const { cookie, id } = await owner();
    const other = await signInByCode('bia@example.com');

    const response = await publish(id, other);

    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe('site.not_found');
    expect((await publish(id, '')).status).toBe(302);
    expect((await publish(id, cookie, '{"rev":1}', 'https://evil.test')).status).toBe(403);
    expect(await versions()).toEqual([]);
    expect((await get(`/editar/${id}`, cookie)).status).toBe(200);
  });
});

const unpublish = (id: string, cookie: string, body = '{}', origin = ORIGIN) =>
  send(`/editar/${id}/despublicar`, cookie, body, origin);

const status = (id: string) =>
  DB.prepare('select status from sites where id = ?').bind(id).first('status');

describe('unpublishing', () => {
  it('goes back to draft, deletes the published copy, keeps versions and never touches KV', async () => {
    const { cookie, id } = await owner();
    await publish(id, cookie);
    later();
    const put = vi.spyOn(SITE_HOSTS, 'put');
    const del = vi.spyOn(SITE_HOSTS, 'delete');

    const response = await unpublish(id, cookie);

    expect(response.status).toBe(200);
    expect(await status(id)).toBe('draft');
    expect(await published(id)).toBeUndefined();
    expect(await BUCKET.head(`sites/${id}/v1/site.json`)).not.toBeNull();
    expect(await versions()).toEqual([{ version: 1, state: 'pending' }]);
    expect(await SITE_HOSTS.get('host:loja.plovatto.dev')).toBe(id);
    expect(put).not.toHaveBeenCalled();
    expect(del).not.toHaveBeenCalled();
  });

  it('answers success again and on a site that was never published', async () => {
    const { cookie, id } = await owner();

    expect((await unpublish(id, cookie)).status).toBe(200);
    await publish(id, cookie);
    later();
    expect((await unpublish(id, cookie)).status).toBe(200);
    expect((await unpublish(id, cookie)).status).toBe(200);
    expect(await status(id)).toBe('draft');
    expect(await versions()).toEqual([{ version: 1, state: 'pending' }]);
  });

  it('publishes again with the same content and restores the copy', async () => {
    const { cookie, id } = await owner();
    await publish(id, cookie);
    later();
    await unpublish(id, cookie);

    expect((await publish(id, cookie)).status).toBe(200);

    expect(await status(id)).toBe('published');
    expect(await published(id)).toEqual(site);
    expect(await versions()).toEqual([{ version: 1, state: 'live' }]);
  });

  it('needs a sign-in less than 15 minutes old', async () => {
    const { cookie, id } = await owner();
    await publish(id, cookie);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 15 * 60_000 + 1000);

    const response = await unpublish(id, cookie);

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('/entrar?reauth=1');
    vi.useRealTimers();
    expect(await status(id)).toBe('published');
    expect(await published(id)).toEqual(site);
  });

  it('hides the site from another account and needs a session and the same origin', async () => {
    const { cookie, id } = await owner();
    await publish(id, cookie);
    const other = await signInByCode('bia@example.com');

    const response = await unpublish(id, other);

    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe('site.not_found');
    expect((await unpublish(id, '')).status).toBe(302);
    expect((await unpublish(id, cookie, '{}', 'https://evil.test')).status).toBe(403);
    expect(await status(id)).toBe('published');
    expect(await published(id)).toEqual(site);
  });

  it.each(['', '{', '[]', '{"rev":1}', `{${' '.repeat(100)}}`])(
    'refuses the body %j',
    async (body) => {
      const { cookie, id } = await owner();
      await publish(id, cookie);

      const response = await unpublish(id, cookie, body);

      expect(response.status).toBe(400);
      expect(await errorOf(response)).toBe('request.invalid');
      expect(await status(id)).toBe('published');
    },
  );

  it('answers not found to an id that is not an id', async () => {
    const { cookie } = await owner();

    const response = await unpublish('not-an-id', cookie);

    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe('site.not_found');
  });

  it('answers an unexpected error and finishes on retry when storage fails', async () => {
    const { cookie, id } = await owner();
    await publish(id, cookie);
    later();
    vi.spyOn(BUCKET, 'delete').mockRejectedValueOnce(new Error('r2'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const failed = await unpublish(id, cookie);

    expect(failed.status).toBe(500);
    expect(await errorOf(failed)).toBe('error.unexpected');
    expect(await status(id)).toBe('published');
    expect((await unpublish(id, cookie)).status).toBe(200);
    expect(await published(id)).toBeUndefined();
  });
});

describe('unpublishing safety', () => {
  it('keeps the site published for the editor when the database fails after the copy is gone', async () => {
    const { cookie, id } = await owner();
    await publish(id, cookie);
    later();
    await DB.prepare(
      "create trigger block_unpublish before update on sites begin select raise(abort, 'blocked'); end",
    ).run();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const failed = await unpublish(id, cookie);
    await DB.prepare('drop trigger block_unpublish').run();

    expect(failed.status).toBe(500);
    expect(await published(id)).toBeUndefined();
    expect(await status(id)).toBe('published');
    expect(await versions()).toEqual([{ version: 1, state: 'live' }]);
    expect((await unpublish(id, cookie)).status).toBe(200);
    expect(await status(id)).toBe('draft');
  });

  it('restores a missing published copy when the same content is published again', async () => {
    const { cookie, id } = await owner();
    await publish(id, cookie);
    await BUCKET.delete(`sites/${id}/published.json`);

    expect((await publish(id, cookie)).status).toBe(200);

    expect(await published(id)).toEqual(site);
    expect(await versions()).toHaveLength(1);
  });

  it('refuses to unpublish inside the cooldown, also right after republishing', async () => {
    const { cookie, id } = await owner();
    await publish(id, cookie);

    const early = await unpublish(id, cookie);

    expect(early.status).toBe(429);
    expect(await errorOf(early)).toBe('unpublish.too_soon');
    expect(await status(id)).toBe('published');
    expect(await published(id)).toEqual(site);
    later();
    expect((await unpublish(id, cookie)).status).toBe(200);
    await publish(id, cookie);
    expect((await unpublish(id, cookie)).status).toBe(429);
    expect(await status(id)).toBe('published');
  });
});

describe('unpublishing limits', () => {
  it('refuses once the daily cap of the site is used and keeps everything online', async () => {
    const { cookie, id } = await owner();
    await publish(id, cookie);
    later();
    const day = new Date().toISOString().slice(0, 10);
    await DB.prepare('insert into auth_limits (key, count, expires_at) values (?, 30, ?)')
      .bind(`unpublish:${id}:${day}`, Date.now() + 3_600_000)
      .run();

    const response = await unpublish(id, cookie);

    expect(response.status).toBe(429);
    expect(await errorOf(response)).toBe('unpublish.daily_limit');
    expect(await status(id)).toBe('published');
    expect(await published(id)).toEqual(site);
  });
});

describe('site address', () => {
  it('points the host at the new site', async () => {
    const { id } = await owner('ana@example.com', 'endereco');

    expect(await SITE_HOSTS.get('host:endereco.plovatto.dev')).toBe(id);
  });

  it('removes the site and keeps the reservation when KV fails', async () => {
    const cookie = await signInByCode();
    vi.spyOn(SITE_HOSTS, 'put').mockRejectedValueOnce(new Error('kv'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const response = await post('/?index', { name: 'Loja', slug: 'loja' }, { cookie });

    expect(response.status).toBe(500);
    expect(await DB.prepare('select count(*) as total from sites').first('total')).toBe(0);
    expect(await DB.prepare('select count(*) as total from site_slugs').first('total')).toBe(0);
    expect(await DB.prepare('select count from kv_writes').first('count')).toBe(1);
  });

  it('refuses a new address once the daily cap is used', async () => {
    const cookie = await signInByCode();
    await DB.prepare('insert into kv_writes (day, count) values (?, 800)')
      .bind(new Date().toISOString().slice(0, 10))
      .run();

    const response = await post('/?index', { name: 'Loja', slug: 'loja' }, { cookie });

    expect(response.status).toBe(409);
    expect(await response.text()).toContain('data-error="address.daily_limit"');
  });
});
