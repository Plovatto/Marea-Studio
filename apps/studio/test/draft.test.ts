import { describe, expect, it } from 'vitest';
import { MAX_BODY_BYTES } from '../app/sites/draft.server.ts';
import { defaultSite } from '../app/sites/default-site.ts';
import worker from '../workers/app.ts';
import { DB, get, ORIGIN, post, signInByCode, useApp } from './setup.ts';

useApp();

const site = defaultSite('Loja', 'pt-BR');
const changed = { ...site, meta: { ...site.meta, title: 'Outra loja' } };

async function owner(email = 'ana@example.com', slug = 'loja') {
  const cookie = await signInByCode(email);
  await post('/?index', { name: 'Loja', slug }, { cookie });
  const row = await DB.prepare('select id from sites where slug = ?')
    .bind(slug)
    .first<{ id: string }>();
  return { cookie, id: row?.id ?? '' };
}

const save = (id: string, cookie: string, body: string, origin = ORIGIN) =>
  worker.fetch(
    new Request(`${ORIGIN}/editar/${id}/rascunho`, {
      method: 'POST',
      body,
      headers: { cookie, origin, 'content-type': 'application/json' },
    }),
  );

const errorOf = async (response: Response) => (await response.json<{ error: string }>()).error;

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

  it('refuses a stale rev', async () => {
    const { cookie, id } = await owner();
    await save(id, cookie, payload());

    const response = await save(id, cookie, payload(site));

    expect(response.status).toBe(409);
    expect(await errorOf(response)).toBe('draft.conflict');
  });

  it.each([
    ['broken JSON', '{'],
    ['an unknown field', JSON.stringify({ rev: 1, site: changed, extra: true })],
    ['an invalid site', payload({ ...changed, sections: 'none' })],
    ['a rev below one', payload(changed, 0)],
  ])('refuses %s', async (_case, body) => {
    const { cookie, id } = await owner();

    const response = await save(id, cookie, body);

    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe('request.invalid');
    expect(await storedRev()).toBe(1);
  });

  it('refuses a body over the limit', async () => {
    const { cookie, id } = await owner();

    const response = await save(id, cookie, ' '.repeat(MAX_BODY_BYTES + 1));

    expect(response.status).toBe(413);
    expect(await errorOf(response)).toBe('draft.too_large');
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
});
