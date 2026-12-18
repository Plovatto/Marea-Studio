import { describe, expect, it } from 'vitest';
import {
  changeSlug,
  findSiteHosts,
  getSite,
  isSlugFree,
  reserveHostWrites,
  SLUG_CHANGE_DAILY_LIMIT,
} from '../src/index.ts';
import { ana, bia, clock, create, DAY, KV_LIMIT, moveSlug, START, used, useSite } from './setup.ts';

const current = useSite('antigo');

const change = (slug: string) => moveSlug(ana(), current.id, slug);

const reserve = (writes: number, kvDailyLimit = KV_LIMIT, context = ana()) =>
  reserveHostWrites(context, current.id, { writes, kvDailyLimit });

describe('address change writes', () => {
  it('reserves two host writes for a change and a take-back, none for a repeat', async () => {
    expect(await used()).toBe(1);

    await expect(change('novo')).resolves.toMatchObject({ slug: 'novo', changed: true });
    expect(await used()).toBe(3);
    await expect(change('novo')).resolves.toMatchObject({ slug: 'novo', changed: false });
    expect(await used()).toBe(3);
    await expect(change('antigo')).resolves.toMatchObject({ slug: 'antigo', changed: true });
    expect(await used()).toBe(5);
  });

  it('marks only one of two simultaneous changes as the one that changed', async () => {
    const results = await Promise.all([change('novo'), change('novo')]);

    expect(results.filter((result) => result.changed)).toHaveLength(1);
    expect(await used()).toBe(3);
  });

  it('changes nothing when the day has fewer than two host writes left', async () => {
    await expect(changeSlug(ana(), current.id, 'novo', { kvDailyLimit: 2 })).rejects.toMatchObject({
      code: 'ADDRESS_DAILY_LIMIT',
    });

    expect(await getSite(ana(), current.id)).toMatchObject({ slug: 'antigo', slugChangedAt: null });
    expect(await isSlugFree(bia(), 'novo')).toBe(true);
    expect(await used()).toBe(1);
    clock.now += DAY;
    await expect(changeSlug(ana(), current.id, 'novo', { kvDailyLimit: 2 })).resolves.toMatchObject(
      { slug: 'novo', changed: true },
    );
  });

  it.each([0, 1000, 1.5])('rejects a daily host write limit of %s', async (limit) => {
    await expect(changeSlug(ana(), current.id, 'novo', { kvDailyLimit: limit })).rejects.toThrow();
    expect(await getSite(ana(), current.id)).toMatchObject({ slug: 'antigo' });
  });

  it('caps changes and take-backs per account per UTC day', async () => {
    const slugs = ['novo', 'antigo', 'novo', 'antigo', 'novo'];
    expect(slugs).toHaveLength(SLUG_CHANGE_DAILY_LIMIT);
    for (const slug of slugs) await change(slug);

    await expect(change('antigo')).rejects.toMatchObject({ code: 'SLUG_CHANGE_DAILY_LIMIT' });
    expect(await getSite(ana(), current.id)).toMatchObject({ slug: 'novo' });
    clock.now = START + DAY;
    await expect(change('antigo')).resolves.toMatchObject({ slug: 'antigo', changed: true });
  });

  it('spends no change of the day on a taken, reserved or too early address', async () => {
    await create(bia(), 'ocupado');
    for (let attempt = 0; attempt <= SLUG_CHANGE_DAILY_LIMIT; attempt += 1) {
      await expect(change('ocupado')).rejects.toMatchObject({ code: 'SLUG_TAKEN' });
    }
    await change('novo');
    for (let attempt = 0; attempt <= SLUG_CHANGE_DAILY_LIMIT; attempt += 1) {
      await expect(change('outro')).rejects.toMatchObject({ code: 'SLUG_CHANGE_TOO_SOON' });
    }
    await expect(change('antigo')).resolves.toMatchObject({ changed: true });
  });
});

describe('site hosts', () => {
  it('returns the current address and the latest old one until it is released', async () => {
    expect(await findSiteHosts(ana(), current.id)).toMatchObject({
      site: { slug: 'antigo' },
      previous: undefined,
    });

    await change('novo');
    clock.now = START + DAY;
    await change('antigo');

    expect(await findSiteHosts(ana(), current.id)).toMatchObject({
      site: { slug: 'antigo' },
      previous: { slug: 'novo', releasedAt: START + 31 * DAY },
    });
    clock.now = START + 31 * DAY;
    expect((await findSiteHosts(ana(), current.id)).previous).toBeUndefined();
  });

  it('hides the hosts of another account', async () => {
    await expect(findSiteHosts(bia(), current.id)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});

describe('host write retry reservation', () => {
  it('reserves the asked writes under the daily cap', async () => {
    await reserve(2);
    await reserve(1);
    expect(await used()).toBe(4);

    await expect(reserve(2, 5)).rejects.toMatchObject({ code: 'ADDRESS_DAILY_LIMIT' });
    expect(await used()).toBe(4);
  });

  it('spends nothing for another account', async () => {
    await expect(reserve(1, KV_LIMIT, bia())).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(await used()).toBe(1);
  });

  it('counts each retry as an address change of the day', async () => {
    for (let attempt = 0; attempt < SLUG_CHANGE_DAILY_LIMIT; attempt += 1) await reserve(1);

    await expect(reserve(1)).rejects.toMatchObject({ code: 'SLUG_CHANGE_DAILY_LIMIT' });
    expect(await used()).toBe(1 + SLUG_CHANGE_DAILY_LIMIT);
  });

  it.each([0, 3, 1.5])('rejects %s writes', async (writes) => {
    await expect(reserve(writes)).rejects.toThrow();
    expect(await used()).toBe(1);
  });
});
