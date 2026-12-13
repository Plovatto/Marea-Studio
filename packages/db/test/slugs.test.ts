import { describe, expect, it } from 'vitest';
import { changeSlug, getSite, isSlugFree, purgeExpiredSlugs } from '../src/index.ts';
import { ana, bia, clock, create, DAY, DB, START, useSite } from './setup.ts';

const current = useSite('antigo');

const change = (slug: string) => changeSlug(ana(), current.id, slug);

describe('slug change', () => {
  it('reserves the old slug against other owners for 30 days', async () => {
    await expect(change('novo')).resolves.toMatchObject({ slug: 'novo' });
    clock.now = START + 30 * DAY - 1;
    await expect(create(bia(), 'antigo')).rejects.toMatchObject({ code: 'SLUG_TAKEN' });
    clock.now = START + 30 * DAY;
    await expect(create(bia(), 'antigo')).resolves.toMatchObject({ slug: 'antigo' });
  });

  it('lets another site change to an expired slug', async () => {
    await change('novo');
    const other = await create(bia(), 'outra');
    clock.now = START + 30 * DAY;
    await expect(changeSlug(bia(), other.id, 'antigo')).resolves.toMatchObject({ slug: 'antigo' });
  });

  it('allows one change per 30 days', async () => {
    await change('novo');
    clock.now = START + 30 * DAY - 1;
    await expect(change('terceiro')).rejects.toMatchObject({
      code: 'SLUG_CHANGE_TOO_SOON',
      availableAt: START + 30 * DAY,
    });
    clock.now = START + 30 * DAY;
    await expect(change('terceiro')).resolves.toMatchObject({ slug: 'terceiro' });
  });

  it('takes back its own reserved slug without counting a change', async () => {
    await change('novo');
    clock.now = START + DAY;
    await expect(change('antigo')).resolves.toMatchObject({
      slug: 'antigo',
      slugChangedAt: START,
    });
    await expect(change('novo')).resolves.toMatchObject({ slug: 'novo' });
    await expect(change('terceiro')).rejects.toMatchObject({ code: 'SLUG_CHANGE_TOO_SOON' });
  });

  it('has effect once when repeated or sent twice at the same time', async () => {
    const results = await Promise.all([change('novo'), change('novo')]);
    expect(results.map((result) => result.slug)).toEqual(['novo', 'novo']);
    await expect(change('novo')).resolves.toMatchObject({ slugChangedAt: START });
    await expect(create(bia(), 'novo')).rejects.toMatchObject({ code: 'SLUG_TAKEN' });
  });

  it('keeps the current slug when the new one is taken or invalid', async () => {
    await create(bia(), 'ocupado');
    await expect(change('ocupado')).rejects.toMatchObject({ code: 'SLUG_TAKEN' });
    await expect(change('admin')).rejects.toThrow();
    expect(await getSite(ana(), current.id)).toMatchObject({ slug: 'antigo', slugChangedAt: null });
    await expect(create(bia(), 'antigo')).rejects.toMatchObject({ code: 'SLUG_TAKEN' });
  });

  it('purges only expired reservations', async () => {
    await change('novo');
    expect(await purgeExpiredSlugs(DB, START + 30 * DAY - 1)).toBe(0);
    expect(await purgeExpiredSlugs(DB, START + 30 * DAY)).toBe(1);
  });
});

describe('slug availability', () => {
  it('follows the current slug and the 30 day hold', async () => {
    const created = await create(ana(), 'primeiro');
    expect(await isSlugFree(bia(), 'primeiro')).toBe(false);
    expect(await isSlugFree(bia(), 'segundo')).toBe(true);

    await changeSlug(ana(), created.id, 'segundo');
    expect(await isSlugFree(bia(), 'primeiro')).toBe(false);

    clock.now += 30 * DAY;
    expect(await isSlugFree(bia(), 'primeiro')).toBe(true);
    expect(await isSlugFree(bia(), 'segundo')).toBe(false);
  });
});
