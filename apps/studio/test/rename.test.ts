import { describe, expect, it } from 'vitest';
import { LIMITS } from '@marea/schema';
import {
  createOwnedSite as owner,
  DB,
  get,
  jsonErrorOf as errorOf,
  ORIGIN,
  postBody as send,
  signInByCode,
  withApp,
} from './setup.ts';

withApp();

const rename = (id: string, cookie: string, name: unknown, origin = ORIGIN) =>
  send(`/renomear/${id}`, cookie, JSON.stringify({ name }), origin);

const stored = async (id: string) =>
  DB.prepare('select name from sites where id = ?').bind(id).first<{ name: string }>();

describe('rename a site', () => {
  it('renames, trims and accepts emoji and accents', async () => {
    const { cookie, id } = await owner();

    const response = await rename(id, cookie, '  Café ☕ da Ana  ');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ name: 'Café ☕ da Ana' });
    expect((await stored(id))?.name).toBe('Café ☕ da Ana');
    expect(await (await get('/', cookie)).text()).toContain('Café ☕ da Ana');
  });

  it('accepts the longest name and refuses one more character', async () => {
    const { cookie, id } = await owner();

    expect((await rename(id, cookie, 'a'.repeat(LIMITS.siteName))).status).toBe(200);
    const response = await rename(id, cookie, 'b'.repeat(LIMITS.siteName + 1));

    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe('name.invalid');
    expect((await stored(id))?.name).toBe('a'.repeat(LIMITS.siteName));
  });

  it.each(['', '   ', '\n\t'])('refuses the name %j', async (name) => {
    const { cookie, id } = await owner();

    const response = await rename(id, cookie, name);

    expect(response.status).toBe(400);
    expect(await errorOf(response)).toBe('name.invalid');
    expect((await stored(id))?.name).toBe('Loja');
  });

  it.each([{}, { name: 5 }, { name: 'x', extra: 1 }, [], null])(
    'refuses the body %j',
    async (body) => {
      const { cookie, id } = await owner();

      const response = await send(`/renomear/${id}`, cookie, JSON.stringify(body));

      expect(response.status).toBe(400);
      expect(await errorOf(response)).toBe('request.invalid');
    },
  );

  it('refuses text that is not JSON and a huge body', async () => {
    const { cookie, id } = await owner();

    expect((await send(`/renomear/${id}`, cookie, 'name=x')).status).toBe(400);
    expect((await rename(id, cookie, 'x'.repeat(5000))).status).toBe(400);
    expect((await stored(id))?.name).toBe('Loja');
  });

  it('is repeatable and writes nothing when the name is the same', async () => {
    const { cookie, id } = await owner();
    await DB.exec('create table writes (n integer)');
    await DB.exec(
      'create trigger watch after update on sites begin insert into writes values (1); end',
    );
    const writes = async () =>
      (await DB.prepare('select count(*) as total from writes').first<{ total: number }>())?.total;

    expect((await rename(id, cookie, 'Loja')).status).toBe(200);
    expect((await rename(id, cookie, ' Loja ')).status).toBe(200);
    expect(await writes()).toBe(0);

    expect((await rename(id, cookie, 'Nova')).status).toBe(200);
    expect((await rename(id, cookie, 'Nova')).status).toBe(200);
    expect(await writes()).toBe(1);
    await DB.exec('drop trigger watch');
    await DB.exec('drop table writes');
  });

  it('keeps the address, the draft and the owner untouched', async () => {
    const { cookie, id } = await owner();
    const before = await DB.prepare(
      'select (select json from site_drafts) as json, slug, owner_user_id from sites where id = ?',
    )
      .bind(id)
      .first();

    await rename(id, cookie, 'Outro nome');

    const after = await DB.prepare(
      'select (select json from site_drafts) as json, slug, owner_user_id from sites where id = ?',
    )
      .bind(id)
      .first();
    expect(after).toEqual(before);
  });

  it('last writer wins after concurrent renames and leaves one valid name', async () => {
    const { cookie, id } = await owner();
    const names = ['A', 'B', 'C', 'D'];

    const responses = await Promise.all(names.map((name) => rename(id, cookie, name)));

    expect(responses.map((response) => response.status)).toEqual([200, 200, 200, 200]);
    expect(names).toContain((await stored(id))?.name);
  });

  it('answers not found for another account, a bad id, and keeps the name', async () => {
    const { cookie, id } = await owner();
    const other = await signInByCode('bia@example.com');

    for (const target of [id, 'not-an-id', '0190b1c2-d3e4-4f50-8a6b-7c8d9e0f1a2b']) {
      const response = await rename(target, other, 'Invadido');
      expect(response.status).toBe(404);
      expect(await errorOf(response)).toBe('site.not_found');
    }
    expect((await rename(id, other, 'Loja')).status).toBe(404);
    expect((await stored(id))?.name).toBe('Loja');
    expect((await rename(id, cookie, 'Minha')).status).toBe(200);
  });

  it('needs a session and the same origin', async () => {
    const { cookie, id } = await owner();

    expect((await rename(id, '', 'X')).status).toBe(302);
    expect((await rename(id, cookie, 'X', 'https://evil.test')).status).toBe(403);
    expect((await stored(id))?.name).toBe('Loja');
  });
});
