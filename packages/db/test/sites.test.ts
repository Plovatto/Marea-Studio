import { describe, expect, it } from 'vitest';
import { changeSlug, createSite, getSite, listSites, readDraft, renameSite } from '../src/index.ts';
import { ana, bia, create, exec, site, START, useDatabase } from './setup.ts';

useDatabase();

describe('create site', () => {
  it('creates the site with its first draft', async () => {
    const created = await create(ana(), 'loja');
    expect(created).toMatchObject({ slug: 'loja', status: 'draft', createdAt: START });
    expect(created.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(await readDraft(ana(), created.id)).toMatchObject({ rev: 1, site });
  });

  it.each([
    { name: '  ', slug: 'loja' },
    { name: 'Loja', slug: 'www' },
    { name: 'Loja', slug: 'a--b' },
  ])('rejects %o and writes nothing', async (input) => {
    await expect(
      createSite(ana(), { ...input, site, maxSitesPerOwner: 3, kvDailyLimit: 800 }),
    ).rejects.toThrow();
    expect(await listSites(ana())).toEqual([]);
  });

  it.each([0, 1.5, -1])('rejects a site limit of %s', async (maxSitesPerOwner) => {
    await expect(
      createSite(ana(), { name: 'Loja', slug: 'loja', site, maxSitesPerOwner, kvDailyLimit: 800 }),
    ).rejects.toThrow();
  });

  it('keeps one winner when two creations race for a slug', async () => {
    const results = await Promise.allSettled([create(ana(), 'loja'), create(bia(), 'loja')]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.find((result) => result.status === 'rejected')).toMatchObject({
      reason: { code: 'SLUG_TAKEN' },
    });
    expect([...(await listSites(ana())), ...(await listSites(bia()))]).toHaveLength(1);
  });

  it('stops at the limit per owner, even in parallel', async () => {
    await create(ana(), 'um1');
    await create(ana(), 'um2');
    const results = await Promise.allSettled([create(ana(), 'um3'), create(ana(), 'um4')]);
    expect(results.find((result) => result.status === 'rejected')).toMatchObject({
      reason: { code: 'LIMIT_REACHED' },
    });
    expect(await listSites(ana())).toHaveLength(3);
    await expect(create(bia(), 'outra')).resolves.toMatchObject({ slug: 'outra' });
  });
});

describe('tenant isolation', () => {
  it('hides the site of another owner', async () => {
    const { id } = await create(ana(), 'loja');
    await expect(getSite(bia(), id)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(readDraft(bia(), id)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(changeSlug(bia(), id, 'minha')).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(renameSite(bia(), id, 'Roubado')).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(renameSite(bia(), id, 'loja')).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(await listSites(bia())).toEqual([]);
    expect(await getSite(ana(), id)).toMatchObject({ slug: 'loja', name: 'loja' });
  });
});

describe('renameSite', () => {
  it('changes only the name and reports whether it wrote', async () => {
    const { id } = await create(ana(), 'loja');

    await expect(renameSite(ana(), id, ' Nova ')).resolves.toEqual({ name: 'Nova', changed: true });
    await expect(renameSite(ana(), id, 'Nova')).resolves.toEqual({ name: 'Nova', changed: false });
    expect(await getSite(ana(), id)).toMatchObject({ slug: 'loja', name: 'Nova' });
  });

  it('rejects an invalid name before writing', async () => {
    const { id } = await create(ana(), 'loja');

    await expect(renameSite(ana(), id, '   ')).rejects.toThrow();
    expect(await getSite(ana(), id)).toMatchObject({ name: 'loja' });
  });
});

describe('database constraints', () => {
  it.each(["status = 'gone'", "slug = 'A B'", "slug = '-ab'", "name = '  '"])(
    'rejects %s',
    async (change) => {
      const { id } = await create(ana(), 'loja');
      await expect(exec(`update sites set ${change} where id = ?`, id)).rejects.toThrow(/CHECK/);
    },
  );

  it('cascades on site delete and protects the owner', async () => {
    const { id } = await create(ana(), 'loja');
    await expect(exec("delete from user where id = 'ana'")).rejects.toThrow(/FOREIGN KEY/);
    await exec('delete from sites where id = ?', id);
    for (const table of ['site_drafts', 'site_slugs']) {
      const rows = await exec(`select * from ${table}`);
      expect(rows.results).toEqual([]);
    }
  });
});
