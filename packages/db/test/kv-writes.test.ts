import { describe, expect, it } from 'vitest';
import { createSite, discardSite, isSlugFree, listSites, type Context } from '../src/index.ts';
import { ana, bia, clock, DAY, DB, site, useDatabase } from './setup.ts';

useDatabase();

const createWith = (context: Context, slug: string, kvDailyLimit: number) =>
  createSite(context, { name: slug, slug, site, maxSitesPerOwner: 3, kvDailyLimit });

const used = async () =>
  (await DB.prepare('select sum(count) as total from kv_writes').first<{ total: number }>())?.total;

describe('address writes', () => {
  it('lets only one of two creations take the last write of the day', async () => {
    const results = await Promise.allSettled([
      createWith(ana(), 'loja', 1),
      createWith(bia(), 'cafe', 1),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.find((result) => result.status === 'rejected')).toMatchObject({
      reason: { code: 'ADDRESS_DAILY_LIMIT' },
    });
    expect(await used()).toBe(1);
  });

  it('opens again on the next UTC day', async () => {
    await createWith(ana(), 'loja', 1);
    clock.now += DAY;

    await expect(createWith(ana(), 'cafe', 1)).resolves.toMatchObject({ slug: 'cafe' });
  });

  it('spends nothing on a taken slug or a full account', async () => {
    await createWith(ana(), 'loja', 10);
    await expect(createWith(bia(), 'loja', 10)).rejects.toMatchObject({ code: 'SLUG_TAKEN' });
    await createWith(ana(), 'dois', 10);
    await createWith(ana(), 'tres', 10);
    await expect(createWith(ana(), 'quatro', 10)).rejects.toMatchObject({ code: 'LIMIT_REACHED' });

    expect(await used()).toBe(3);
  });

  it.each([0, 1000, 1.5])('rejects a daily limit of %s', async (limit) => {
    await expect(createWith(ana(), 'loja', limit)).rejects.toThrow();
  });

  it('discards a draft site and frees its slug, keeping the spent write', async () => {
    const { id } = await createWith(ana(), 'loja', 10);

    await discardSite(ana(), id);

    expect(await listSites(ana())).toEqual([]);
    expect(await isSlugFree(ana(), 'loja')).toBe(true);
    expect(await used()).toBe(1);
  });

  it('never discards the site of another owner', async () => {
    const { id } = await createWith(ana(), 'loja', 10);

    await expect(discardSite(bia(), id)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(await listSites(ana())).toHaveLength(1);
  });
});
