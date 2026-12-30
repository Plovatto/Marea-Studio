import freeButton from '../../../packages/schema/examples/free-button.json' with { type: 'json' };
import { env } from 'cloudflare:workers';
import { describe, expect, it, vi } from 'vitest';
import { disableApp, enableSiteWide } from '@marea/apps-kit';
import { restoreSite, suspendSite } from '@marea/db';
import { collectFields, siteSchema, sourceHashOf } from '@marea/schema';
import { sha256Hex } from '@marea/worker-kit';
import { createSection } from '../app/lib/sections.ts';
import { loadEditor } from '../app/sites/draft.server.ts';
import { defaultSite } from '../app/sites/default-site.ts';
import { pagesOf } from '../app/sites/translate.server.ts';
import {
  createOwnedSite as owner,
  DB,
  get,
  jsonErrorOf as errorOf,
  ORIGIN,
  post,
  postBody as send,
  signInByCode,
  userId,
  withApp,
} from './setup.ts';
import { testimonialsWith } from './testimonials.ts';

withApp();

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

const liveMetadata = async (id: string) =>
  (await BUCKET.head(`sites/${id}/published.json`))?.customMetadata;

const published = async (id: string) =>
  (await BUCKET.get(`sites/${id}/published.json`))?.json<typeof site>();

const versions = async () =>
  (await DB.prepare('select version, state from site_versions order by version').all()).results;

const later = () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.now() + 31_000);
};

const siteHashes = async (run: () => Promise<unknown>) => {
  const digest = vi.spyOn(crypto.subtle, 'digest');
  try {
    await run();
    const decoder = new TextDecoder();
    return digest.mock.calls.filter(([, data]) =>
      decoder.decode(data).startsWith('{"schemaVersion":'),
    ).length;
  } finally {
    digest.mockRestore();
  }
};

const publishCounted = (id: string, cookie: string, body?: string) =>
  siteHashes(async () => {
    expect((await publish(id, cookie, body)).status).toBe(200);
  });

const publicationOf = async (id: string) =>
  (await loadEditor(await userId('ana@example.com'), id)).publication;

const publicationCounted = (id: string, expected: string) =>
  siteHashes(async () => {
    expect(await publicationOf(id)).toBe(expected);
  });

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

    const hashes = await publishCounted(id, cookie, '{"rev":3}');

    expect(hashes).toBe(1);
    expect(put).not.toHaveBeenCalled();
    expect(await versions()).toHaveLength(1);
  });

  it('trusts the live revision over the stored hash while the draft revision matches', async () => {
    const { cookie, id } = await owner();
    await publish(id, cookie);
    await DB.prepare('update site_versions set content_hash = ? where version = 1')
      .bind('f'.repeat(64))
      .run();

    expect(await publicationCounted(id, 'published')).toBe(0);
  });

  it.each([1, 2, 3, 4, 5])(
    'treats a copy published under schema version %s as unchanged',
    async (version) => {
      const { cookie, id } = await owner();
      await publish(id, cookie);
      await save(id, cookie, renamed, 1);
      await save(id, cookie, site, 2);
      const legacy = await sha256Hex(JSON.stringify({ ...site, schemaVersion: version }));
      await DB.prepare('update site_versions set content_hash = ? where version = 1')
        .bind(legacy)
        .run();
      const put = vi.spyOn(BUCKET, 'put');

      const hashes = await publishCounted(id, cookie, '{"rev":3}');

      expect(hashes).toBe(7 - version);
      expect(put).not.toHaveBeenCalled();
      expect(await versions()).toEqual([{ version: 1, state: 'live' }]);
    },
  );

  it('marks a noindex site in the published copy and in its metadata', async () => {
    const { cookie, id } = await owner();
    const hiddenFromSearch = { ...site, meta: { ...site.meta, noindex: true } };
    expect((await save(id, cookie, hiddenFromSearch, 1)).status).toBe(200);

    expect((await publish(id, cookie, '{"rev":2}')).status).toBe(200);

    expect((await published(id))?.meta).toMatchObject({ noindex: true });
    expect((await BUCKET.head(`sites/${id}/published.json`))?.customMetadata).toEqual({
      noindex: '1',
      statistics: '0',
    });
  });

  it('writes no noindex marker for a site that search engines may list', async () => {
    const { cookie, id } = await owner();

    expect((await publish(id, cookie)).status).toBe(200);

    expect(await liveMetadata(id)).toEqual({ statistics: '0' });
  });

  it('publishes the change of noindex as new content', async () => {
    const { cookie, id } = await owner();
    await publish(id, cookie);
    await save(id, cookie, { ...site, meta: { ...site.meta, noindex: true } }, 1);
    later();

    expect((await publish(id, cookie, '{"rev":2}')).status).toBe(200);

    expect(await versions()).toEqual([
      { version: 1, state: 'live' },
      { version: 2, state: 'live' },
    ]);
    expect((await BUCKET.head(`sites/${id}/published.json`))?.customMetadata).toEqual({
      noindex: '1',
      statistics: '0',
    });
  });

  it('keeps goals and vibe out of the public JSON and in the draft', async () => {
    const { cookie, id } = await owner();
    const chosen = { ...site, meta: { ...site.meta, goals: ['sell'], vibe: 'warm' } };
    expect((await save(id, cookie, chosen, 1)).status).toBe(200);

    expect((await publish(id, cookie, '{"rev":2}')).status).toBe(200);

    expect((await published(id))?.meta).toEqual(site.meta);
    const draft = await DB.prepare('select json from site_drafts').first<{ json: string }>();
    expect(JSON.parse(draft?.json ?? '{}')).toMatchObject({
      meta: { goals: ['sell'], vibe: 'warm' },
    });
    expect((await publish(id, cookie, '{"rev":2}')).status).toBe(200);
    expect(await versions()).toEqual([{ version: 1, state: 'live' }]);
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
    vi.spyOn(BUCKET, 'put').mockRejectedValueOnce(new Error('bucket detail'));
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const failed = await publish(id, cookie);

    expect(failed.status).toBe(500);
    expect(logged).toHaveBeenCalledWith('publish failed', 'Error', id);
    expect(JSON.stringify(logged.mock.calls)).not.toContain('bucket detail');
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
    ['a contact form as the only visible section while the app is off', onlyContact],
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

  it('refuses a suspended site, writes nothing and publishes again once restored', async () => {
    const { cookie, id } = await owner();
    await suspendSite(DB, id, 1);

    const response = await publish(id, cookie);

    expect(response.status).toBe(403);
    expect(await errorOf(response)).toBe('site.suspended');
    expect(await versions()).toEqual([]);
    expect(await published(id)).toBeUndefined();

    await restoreSite(DB, id);
    expect((await publish(id, cookie)).status).toBe(200);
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

describe('publish state checks', () => {
  it('hashes the site once for the first publication', async () => {
    const { cookie, id } = await owner();

    expect(await publishCounted(id, cookie)).toBe(1);
    expect(await versions()).toEqual([{ version: 1, state: 'live' }]);
  });

  it('hashes nothing when the live version holds the draft revision', async () => {
    const { cookie, id } = await owner();
    await publish(id, cookie);
    const put = vi.spyOn(BUCKET, 'put');

    const hashes = await publishCounted(id, cookie);

    expect(hashes).toBe(0);
    expect(put).not.toHaveBeenCalled();
    expect(await versions()).toEqual([{ version: 1, state: 'live' }]);
  });

  it('publishes changed content with one hash for the version and five for the earlier schemas', async () => {
    const { cookie, id } = await owner();
    await publish(id, cookie);
    await save(id, cookie, renamed, 1);
    later();

    const hashes = await publishCounted(id, cookie, '{"rev":2}');

    expect(hashes).toBe(6);
    expect(await versions()).toEqual([
      { version: 1, state: 'live' },
      { version: 2, state: 'live' },
    ]);
    expect((await published(id))?.meta.title).toBe('Outra loja');
  });

  it('refuses a stale rev before hashing and keeps the site as it was', async () => {
    const { cookie, id } = await owner();
    await publish(id, cookie);
    await save(id, cookie, renamed, 1);

    const hashes = await siteHashes(async () => {
      const response = await publish(id, cookie, '{"rev":1}');
      expect(response.status).toBe(409);
      expect(await errorOf(response)).toBe('draft.conflict');
    });

    expect(hashes).toBe(0);
    expect(await versions()).toEqual([{ version: 1, state: 'live' }]);
  });

  it('answers a repeated request with the same result and no new version', async () => {
    const { cookie, id } = await owner();
    const first = await publish(id, cookie);

    const hashes = await siteHashes(async () => {
      expect((await publish(id, cookie)).status).toBe(first.status);
    });

    expect(hashes).toBe(0);
    expect(await versions()).toEqual([{ version: 1, state: 'live' }]);
  });

  it('hides the site from another account without hashing', async () => {
    const { id } = await owner();
    const { cookie: other } = await owner('bia@example.com', 'outra');

    const hashes = await siteHashes(async () => {
      expect((await publish(id, other)).status).toBe(404);
    });

    expect(hashes).toBe(0);
    expect(await versions()).toEqual([]);
  });

  it('tells the editor the state without hashing while the live revision is the draft revision', async () => {
    const { cookie, id } = await owner();
    expect(await publicationOf(id)).toBe('never');
    await publish(id, cookie);

    expect(await publicationCounted(id, 'published')).toBe(0);
  });

  it('tells the editor a changed draft with the version hash and the earlier schema hashes', async () => {
    const { cookie, id } = await owner();
    await publish(id, cookie);
    await save(id, cookie, renamed, 1);

    expect(await publicationCounted(id, 'changed')).toBe(6);
  });

  it('tells the editor a draft that came back to the live content with one hash', async () => {
    const { cookie, id } = await owner();
    await publish(id, cookie);
    await save(id, cookie, renamed, 1);
    await save(id, cookie, site, 2);

    expect(await publicationCounted(id, 'published')).toBe(1);
  });
});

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

  it('writes the statistics marker for the app on and off', async () => {
    const { cookie, id } = await owner();
    const on = enableSiteWide(site, 'statistics', { label: 'a', message: 'b' });
    expect((await save(id, cookie, on, 1)).status).toBe(200);

    expect((await publish(id, cookie, '{"rev":2}')).status).toBe(200);
    expect(await liveMetadata(id)).toEqual({ statistics: '1' });

    later();
    expect((await save(id, cookie, disableApp(on, 'statistics'), 2)).status).toBe(200);
    expect((await publish(id, cookie, '{"rev":3}')).status).toBe(200);
    expect(await liveMetadata(id)).toEqual({ statistics: '0' });
  });

  it.each([
    ['adds the statistics marker to a page published without metadata', undefined],
    ['clears a leftover noindex marker when the same content is published again', { noindex: '1' }],
  ])('%s, with no new version', async (_name, customMetadata) => {
    const { cookie, id } = await owner();
    await publish(id, cookie);
    await BUCKET.put(
      `sites/${id}/published.json`,
      JSON.stringify(site),
      customMetadata && { customMetadata },
    );

    expect((await publish(id, cookie)).status).toBe(200);

    expect(await liveMetadata(id)).toEqual({ statistics: '0' });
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

describe('contact form at publish', () => {
  const CONTACT = 'contactsec1';
  const SECOND = 'contactsec2';
  const hosting = (sectionId = CONTACT, enabled = true) => ({
    contact_form: { enabled, config: { sectionId, notify: true } },
  });
  const pointing = (target: string) => ({ text: 'Write to us', targetSectionId: target });

  const withContact = (apps: object, target = CONTACT, only = false) => ({
    ...(only ? hidden : site),
    nav: {
      ...site.nav,
      button: { ...site.nav.button, targetSectionId: target },
      links: [...site.nav.links, pointing(target)],
    },
    sections: [
      ...(only ? hidden : site).sections.map((entry, index) =>
        index === 0
          ? {
              ...entry,
              free: [
                {
                  ...freeButton,
                  id: 'freebutton1',
                  text: 'Write',
                  targetSectionId: target,
                },
              ],
            }
          : entry,
      ),
      createSection('contact', CONTACT, 'en'),
      createSection('contact', SECOND, 'en'),
    ],
    apps,
  });

  const live = async (id: string) =>
    (await BUCKET.get(`sites/${id}/published.json`))?.json<{
      sections: { id: string; free: { id: string }[] }[];
      apps: Record<string, unknown>;
      nav: { button: Record<string, unknown>; links: { targetSectionId?: string }[] };
    }>();

  const publishDraft = async (draft: unknown) => {
    const { cookie, id } = await owner();
    expect((await save(id, cookie, draft, 1)).status).toBe(200);
    const response = await publish(id, cookie, '{"rev":2}');
    return { id, cookie, response };
  };

  const sectionIds = (page: Awaited<ReturnType<typeof live>>) =>
    page?.sections.map((entry) => entry.id);

  const expectHostedOnly = async (id: string) => {
    const page = await live(id);
    expect(sectionIds(page)).toContain(CONTACT);
    expect(sectionIds(page)).not.toContain(SECOND);
    expect(page?.apps).toHaveProperty('contact_form');
    return page;
  };

  it('publishes the section, the app and every target while the app hosts the section', async () => {
    const { id, response } = await publishDraft(withContact(hosting()));

    expect(response.status).toBe(200);
    const page = await expectHostedOnly(id);
    expect(page?.nav.button.targetSectionId).toBe(CONTACT);
    expect(page?.sections[0]?.free).toHaveLength(1);
  });

  it('strips the section, its targets and the app settings while the app is off', async () => {
    const { id, response } = await publishDraft(withContact(hosting(CONTACT, false)));

    expect(response.status).toBe(200);
    const page = await live(id);
    expect(sectionIds(page)).not.toContain(CONTACT);
    expect(sectionIds(page)).not.toContain(SECOND);
    expect(page?.apps).not.toHaveProperty('contact_form');
    expect(page?.nav.button).not.toHaveProperty('targetSectionId');
    expect(page?.nav.links.map((link) => link.targetSectionId)).not.toContain(CONTACT);
    expect(page?.sections[0]?.free).toEqual([]);
  });

  it('strips a contact section the app does not host and its targets, keeps the hosted one', async () => {
    const { id, response } = await publishDraft(withContact(hosting(CONTACT), SECOND));

    expect(response.status).toBe(200);
    expect(JSON.stringify(await expectHostedOnly(id))).not.toContain(SECOND);
  });

  it('strips the section when the app was never turned on', async () => {
    const { id, response } = await publishDraft(withContact({}));

    expect(response.status).toBe(200);
    expect(JSON.stringify(await live(id))).not.toContain(CONTACT);
  });

  it('keeps the section and the app in the draft after publishing without them', async () => {
    const { id } = await publishDraft(withContact(hosting(CONTACT, false)));

    const draft = await DB.prepare('select json from site_drafts where site_id = ?')
      .bind(id)
      .first<{ json: string }>();
    expect(draft?.json).toContain(CONTACT);
    expect(draft?.json).toContain('contact_form');
  });

  it('publishes a page whose only visible section is a contact form the app hosts', async () => {
    const { id, response } = await publishDraft(withContact(hosting(), CONTACT, true));

    expect(response.status).toBe(200);
    expect(sectionIds(await live(id))).toContain(CONTACT);
  });

  it('publishes a new version when the app is turned off, since the draft changed', async () => {
    const { cookie, id } = await publishDraft(withContact(hosting()));

    expect((await save(id, cookie, withContact(hosting(CONTACT, false)), 2)).status).toBe(200);
    later();
    const again = await publish(id, cookie, '{"rev":3}');

    expect(again.status).toBe(200);
    expect(JSON.stringify(await live(id))).not.toContain(CONTACT);
    expect(await versions()).toHaveLength(2);
  });

  it('strips the contact section from the language pages too', () => {
    const draft = withContact(hosting(CONTACT, false)) as unknown as Parameters<typeof pagesOf>[0];
    const kept = withContact(hosting()) as unknown as Parameters<typeof pagesOf>[0];

    const stripped = pagesOf(draft, ['en']);
    const hostedPages = pagesOf(kept, ['en']);

    expect(stripped.en).not.toContain(CONTACT);
    expect(stripped.en).not.toContain('contact_form');
    expect(hostedPages.en).toContain(CONTACT);
    expect(hostedPages.en).not.toContain(SECOND);
  });

  it('writes language pages that the site schema accepts, so visits need not validate them', () => {
    const hosted = withContact(hosting()) as unknown as Parameters<typeof pagesOf>[0];

    const pages = [
      ...Object.values(pagesOf(site, ['es', 'fr'])),
      ...Object.values(pagesOf(hosted, ['en'])),
    ];

    expect(pages).toHaveLength(3);
    for (const page of pages) {
      expect(siteSchema.safeParse(JSON.parse(page)).error).toBeUndefined();
    }
  });

  it('writes accepted translations into language pages that the site schema accepts', () => {
    const base = siteSchema.parse({
      ...site,
      apps: {
        ...site.apps,
        translation: {
          enabled: true,
          config: { languages: ['fr'], switcher: 'top', doNotTranslate: [] },
        },
      },
    });
    const entries = Object.fromEntries(
      collectFields(base, []).map((field) => [
        field.id,
        {
          text: field.text.toUpperCase(),
          sourceHash: sourceHashOf(field.text),
          status: 'translated',
        },
      ]),
    );
    const translated = siteSchema.parse({ ...base, translations: { fr: entries } });

    const page: unknown = JSON.parse(pagesOf(translated, ['fr']).fr ?? '');

    expect(siteSchema.safeParse(page).error).toBeUndefined();
    expect(siteSchema.parse(page).meta.title).toBe(translated.meta.title.toUpperCase());
  });
});
