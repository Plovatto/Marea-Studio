import { describe, expect, it } from 'vitest';
import { changeSlug, getSite } from '../src/index.ts';
import { ana, DB, exec, KV_LIMIT, useSite } from './setup.ts';

const current = useSite('antigo');

const holdReserved = async (slug: string) => {
  await exec('update sites set slug = ? where id = ?', slug, current.id);
  await exec('update site_slugs set slug = ? where site_id = ?', slug, current.id);
};

const change = (slug: string) => changeSlug(ana(), current.id, slug, { kvDailyLimit: KV_LIMIT });

describe('a site whose address is now reserved', () => {
  it('can send the same address again to repair its host mapping', async () => {
    await holdReserved('login');

    await expect(change('login')).resolves.toMatchObject({ slug: 'login', changed: false });
    await expect(getSite(ana(), current.id)).resolves.toMatchObject({ slug: 'login' });
  });

  it('cannot move to another reserved address and nothing changes', async () => {
    await holdReserved('login');

    for (const slug of ['suporte', 'marea-x', 'www']) {
      await expect(change(slug), slug).rejects.toMatchObject({ code: 'SLUG_RESERVED' });
    }
    await expect(getSite(ana(), current.id)).resolves.toMatchObject({
      slug: 'login',
      slugChangedAt: null,
    });
  });

  it('can take its own held address back after leaving it', async () => {
    await holdReserved('login');
    await change('novo');

    await expect(change('login')).resolves.toMatchObject({ slug: 'login', changed: true });
  });

  it('still rejects a malformed address before touching the database', async () => {
    const spent = async () =>
      (await DB.prepare('select sum(count) as n from kv_writes').first<number>('n')) ?? 0;
    const before = await spent();

    for (const slug of ['A', 'a--b', '-ab', 'ab']) {
      await expect(change(slug), slug).rejects.toThrow();
    }

    expect(await spent()).toBe(before);
  });

  it('refuses a reserved address for a site whose address is not reserved', async () => {
    await expect(change('login')).rejects.toMatchObject({ code: 'SLUG_RESERVED' });
  });
});
