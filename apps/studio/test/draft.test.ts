import { LIMITS, siteSchema } from '@marea/schema';
import { migrate } from '@marea/schema/migrations';
import { assertCpuBudget } from '@marea/worker-kit/testing';
import { describe, expect, it, vi } from 'vitest';
import { artOf, withMostArt } from '../../../packages/schema/examples/decorated-site.ts';
import { MAX_BODY_BYTES } from '../app/sites/draft.server.ts';
import { defaultSite } from '../app/sites/default-site.ts';
import {
  createOwnedSite as owner,
  DB,
  get,
  jsonErrorOf as errorOf,
  ORIGIN,
  postBody,
  signInByCode,
  withApp,
} from './setup.ts';

withApp();

const site = defaultSite('Loja', 'pt-BR');
const changed = { ...site, meta: { ...site.meta, title: 'Outra loja' } };

const save = (id: string, cookie: string, body: string, origin = ORIGIN) =>
  postBody(`/editar/${id}/rascunho`, cookie, body, origin);

const foreignFree = {
  ...site,
  sections: site.sections.map((section, index) =>
    index === 0
      ? {
          ...section,
          free: [
            {
              id: 'freeimage001',
              kind: 'imagem',
              x: 0,
              y: 0,
              w: 200,
              rot: 0,
              z: 1,
              opacity: 100,
              image: { key: 'sites/another-site/img/abcdefghij12.webp', alt: '' },
              corners: 'suave',
              frame: 'sombra',
            },
          ],
        }
      : section,
  ),
};

const withMeta = (meta: Record<string, unknown>) => ({ ...site, meta: { ...site.meta, ...meta } });

const foreignKey = 'sites/another-site/img/abcdefghij12.webp';

const payload = (value: unknown = changed, rev: unknown = 1) =>
  JSON.stringify({ rev, site: value });

const storedRev = async () =>
  (await DB.prepare('select rev from site_drafts').first<{ rev: number }>())?.rev;

describe('draft saving', () => {
  it('saves and answers the next rev, once for a repeated request', async () => {
    const { cookie, id } = await owner();

    for (const attempt of [1, 2]) {
      const response = await save(id, cookie, payload());

      expect({ attempt, status: response.status }).toEqual({ attempt, status: 200 });
      expect(await response.json()).toEqual({ rev: 2 });
    }
    expect(await storedRev()).toBe(2);
  });

  it('saves the title, description, noindex and share image of its own site', async () => {
    const { cookie, id } = await owner();
    const meta = {
      title: 'Café 😀',
      description: 'Bolos e doces',
      noindex: true,
      ogImage: `sites/${id}/img/abcdefghij12.webp`,
    };

    const response = await save(id, cookie, payload(withMeta(meta)));

    expect(response.status).toBe(200);
    const stored = await DB.prepare('select json from site_drafts').first<{ json: string }>();
    expect(JSON.parse(stored?.json ?? '{}')).toMatchObject({ meta });
  });

  it('refuses a stale rev', async () => {
    const { cookie, id } = await owner();
    await save(id, cookie, payload());

    const response = await save(id, cookie, payload(site));

    expect(response.status).toBe(409);
    expect(await errorOf(response)).toBe('draft.conflict');
  });

  const withArt = (art: unknown) =>
    payload({
      ...changed,
      sections: changed.sections.map((section, index) =>
        index === 0
          ? {
              ...section,
              decorations: [
                { id: 'deco000001', anchor: 'corner-tl', size: 30, rotation: 0, opacity: 40, art },
              ],
            }
          : section,
      ),
    });

  it.each([
    ['art that is null', withArt(null)],
    ['art that is an empty object', withArt({})],
    ['art that is missing', withArt(undefined)],
    [
      'art with children that are not a list',
      withArt({ tag: 'svg', attrs: { viewBox: '0 0 1 1' }, children: 5 }),
    ],
    ['broken JSON', '{'],
    ['an unknown field', JSON.stringify({ rev: 1, site: changed, extra: true })],
    ['an invalid site', payload({ ...changed, sections: 'none' })],
    ['an unknown field inside the site', payload({ ...changed, extra: true })],
    ['a rev below one', payload(changed, 0)],
    ['a free image of another site', payload(foreignFree)],
    ['a share image of another site', payload(withMeta({ ogImage: foreignKey }))],
    ['a noindex that is not a boolean', payload(withMeta({ noindex: 'yes' }))],
    ['a title over 70 characters', payload(withMeta({ title: 'x'.repeat(LIMITS.metaTitle + 1) }))],
    ['an empty title', payload(withMeta({ title: '' }))],
    [
      'a description over 160 characters',
      payload(withMeta({ description: 'x'.repeat(LIMITS.metaDescription + 1) })),
    ],
  ])('refuses %s', async (_case, body) => {
    const { cookie, id } = await owner();

    const response = await save(id, cookie, body);

    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe('request.invalid');
    expect(await storedRev()).toBe(1);
  });

  it('saves a version 1 body as version 2 and bumps the rev', async () => {
    const { cookie, id } = await owner();

    const response = await save(id, cookie, payload({ ...changed, schemaVersion: 1 }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ rev: 2 });
    const stored = await DB.prepare('select json from site_drafts').first<{ json: string }>();
    expect(JSON.parse(stored?.json ?? '{}')).toEqual(changed);
  });

  it('still refuses a stale rev on a version 1 body', async () => {
    const { cookie, id } = await owner();
    await save(id, cookie, payload(changed));

    const response = await save(id, cookie, payload({ ...site, schemaVersion: 1 }));

    expect(response.status).toBe(409);
    expect(await errorOf(response)).toBe('draft.conflict');
    expect(await storedRev()).toBe(2);
  });

  it('refuses a body written by a newer version and keeps the draft', async () => {
    const { cookie, id } = await owner();

    const response = await save(id, cookie, payload({ ...changed, schemaVersion: 7 }));

    expect(response.status).toBe(409);
    expect(await errorOf(response)).toBe('site.update_required');
    expect(await storedRev()).toBe(1);
  });

  it('refuses a body over the limit', async () => {
    const { cookie, id } = await owner();

    const response = await save(id, cookie, ' '.repeat(MAX_BODY_BYTES + 1));

    expect(response.status).toBe(413);
    expect(await errorOf(response)).toBe('draft.too_large');
  });

  it('answers its own code when the style of the whole site is over its limit', async () => {
    const { cookie, id } = await owner();
    const overStyled = {
      ...changed,
      sections: changed.sections.map((section, index) =>
        index === 0 ? { ...section, style: { title: { note: 'x'.repeat(33_000) } } } : section,
      ),
    };

    const response = await save(id, cookie, payload(overStyled));

    expect(response.status).toBe(413);
    expect(await errorOf(response)).toBe('draft.style_too_large');
    expect(await storedRev()).toBe(1);
  });

  it('keeps the generic answer for an invalid style that is small', async () => {
    const { cookie, id } = await owner();
    const invalid = {
      ...changed,
      sections: changed.sections.map((section, index) =>
        index === 0 ? { ...section, style: { title: { note: 'x' } } } : section,
      ),
    };

    const response = await save(id, cookie, payload(invalid));

    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe('request.invalid');
  });

  it('hides the draft from another account', async () => {
    const { id } = await owner();
    const other = await signInByCode('bia@example.com');

    const response = await save(id, other, payload());

    expect(response.status).toBe(404);
    expect(await errorOf(response)).toBe('site.not_found');
    expect((await get(`/editar/${id}`, other)).status).toBe(404);
    expect(await storedRev()).toBe(1);
  });

  it('requires a session and the same origin', async () => {
    const { cookie, id } = await owner();

    expect((await save(id, '', payload())).status).toBe(302);
    expect((await save(id, cookie, payload(), 'https://evil.test')).status).toBe(403);
    expect(await storedRev()).toBe(1);
  });

  it('opens the editor for the owner and links to it from the home page', async () => {
    const { cookie, id } = await owner();

    expect((await get(`/editar/${id}`, cookie)).status).toBe(200);
    expect(await (await get('/', cookie)).text()).toContain(`/editar/${id}`);
  });

  const store = (id: string, value: unknown) =>
    DB.prepare('update site_drafts set json = ? where site_id = ?')
      .bind(JSON.stringify(value), id)
      .run();

  it('opens a draft stored as schema version 1', async () => {
    const { cookie, id } = await owner();
    await store(id, { ...site, schemaVersion: 1 });

    expect((await get(`/editar/${id}`, cookie, 'en')).status).toBe(200);
  });

  it('tells the owner to update, in the page language, when the draft is newer than this editor', async () => {
    const { cookie, id } = await owner();
    await store(id, { ...site, schemaVersion: 7 });

    const response = await get(`/editar/${id}`, cookie, 'en');

    expect(response.status).toBe(409);
    expect(await response.text()).toContain(
      'This site uses a newer format than this version of the editor can open.',
    );
  });

  it('saves the most decoration art within the CPU budget', async () => {
    const { cookie, id } = await owner();
    const body = payload(withMostArt(site));
    const art = artOf(withMostArt(site)).length;

    expect(art).toBeGreaterThan(60 * 1024);
    expect(art).toBeLessThanOrEqual(LIMITS.decorationBytesTotal);
    expect((await save(id, cookie, body)).status).toBe(200);
    await expect(
      assertCpuBudget(() => migrate((JSON.parse(body) as { site: unknown }).site)),
    ).resolves.toBeUndefined();
  });

  it('validates the site once per save, the largest art site included', async () => {
    const { cookie, id } = await owner();
    const parsing = vi.spyOn(siteSchema, 'safeParse');

    expect((await save(id, cookie, payload(withMostArt(site)))).status).toBe(200);

    expect(parsing).toHaveBeenCalledTimes(1);
  });

  it('validates once and still stores nothing for a stale rev', async () => {
    const { cookie, id } = await owner();
    await save(id, cookie, payload());
    const parsing = vi.spyOn(siteSchema, 'safeParse');

    const response = await save(id, cookie, payload(site));

    expect(response.status).toBe(409);
    expect(parsing).toHaveBeenCalledTimes(1);
    expect(await storedRev()).toBe(2);
  });

  it('validates once for an invalid site and refuses it', async () => {
    const { cookie, id } = await owner();
    const parsing = vi.spyOn(siteSchema, 'safeParse');

    const response = await save(id, cookie, payload({ ...changed, sections: 'none' }));

    expect(response.status).toBe(400);
    expect(parsing).toHaveBeenCalledTimes(1);
    expect(await storedRev()).toBe(1);
  });

  it('validates once for a repeated request and stores it once', async () => {
    const { cookie, id } = await owner();
    const parsing = vi.spyOn(siteSchema, 'safeParse');

    for (let attempt = 0; attempt < 2; attempt += 1) {
      expect((await save(id, cookie, payload())).status).toBe(200);
    }

    expect(parsing).toHaveBeenCalledTimes(2);
    expect(await storedRev()).toBe(2);
  });

  it('refuses a free image of another site after the single validation', async () => {
    const { cookie, id } = await owner();
    const parsing = vi.spyOn(siteSchema, 'safeParse');

    const response = await save(id, cookie, payload(foreignFree));

    expect(response.status).toBe(400);
    expect(parsing).toHaveBeenCalledTimes(1);
    expect(await storedRev()).toBe(1);
  });
});
