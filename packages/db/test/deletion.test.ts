import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import {
  beginDeletion,
  DELETE_DAILY_LIMIT,
  finishDeletion,
  getSite,
  isSlugFree,
  listSites,
} from '../src/index.ts';
import { ana, bia, clock, create, DAY, DB, exec, moveSlug, START, useSite } from './setup.ts';

const current = useSite('loja');

const remove = async (context = ana(), id = current.id, confirmation = 'loja') => {
  const begun = await beginDeletion(context, id, confirmation);
  await finishDeletion(context, id);
  return begun;
};

const seedSubscriber = (id: string, siteId: string, status: string, linked = true, createdAt = 1) =>
  exec(
    `insert into subscribers (id, site_id, plan_id, cycle, amount_minor, currency, name, email,
      status, status_at, asaas_customer_id, asaas_subscription_id, created_at, updated_at)
     values (?, ?, 'basic00001', 'month', 4990, 'BRL', 'Caio', ?, ?, 0, 'cus_1', ?, ?, ?)`,
    id,
    siteId,
    `${id}@example.com`,
    status,
    linked ? `sub_${id}` : null,
    createdAt,
    createdAt,
  );

const count = async (table: string) =>
  (await DB.prepare(`select count(*) as total from ${table}`).first<{ total: number }>())?.total;

describe('deleting a site', () => {
  it('removes the draft, the versions and the site, and reserves the address for 15 days', async () => {
    await exec(
      "insert into site_versions (site_id, version, r2_prefix, published_at, published_by, draft_rev, content_hash, state) values (?, 1, ?, 0, 'ana', 1, ?, 'live')",
      current.id,
      `sites/${current.id}/v1/`,
      'a'.repeat(64),
    );

    const begun = await remove();

    expect(begun).toEqual({ state: 'ready', slugs: ['loja'] });
    for (const table of ['sites', 'site_drafts', 'site_versions', 'site_slugs']) {
      expect(await count(table), table).toBe(0);
    }
    expect(await DB.prepare('select * from deleted_slugs').first()).toEqual({
      slug: 'loja',
      site_id: current.id,
      owner_user_id: 'ana',
      deleted_at: START,
      reserved_until: START + 15 * DAY,
    });
  });

  it('accepts the name, the address or the slug, ignoring case and spaces', async () => {
    for (const typed of ['  LOJA ', 'loja.plovatto.dev', 'Loja.Plovatto.Dev']) {
      await expect(beginDeletion(ana(), current.id, typed)).resolves.toMatchObject({
        state: 'ready',
      });
    }
  });

  it.each(['', '   ', 'other', 'loja.plovatto', 'loj'])(
    'refuses the confirmation %j and changes nothing',
    async (typed) => {
      await expect(beginDeletion(ana(), current.id, typed)).rejects.toMatchObject({
        code: 'DELETE_CONFIRMATION_MISMATCH',
      });
      await expect(getSite(ana(), current.id)).resolves.toMatchObject({ slug: 'loja' });
      expect(await count('deleted_slugs')).toBe(0);
    },
  );

  it('answers NOT_FOUND for the site of another owner and leaves it untouched', async () => {
    await expect(beginDeletion(bia(), current.id, 'loja')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await finishDeletion(bia(), current.id);

    await expect(getSite(ana(), current.id)).resolves.toMatchObject({ slug: 'loja' });
    expect(await count('site_drafts')).toBe(1);
    expect(await count('deleted_slugs')).toBe(0);
  });

  it('does not let another owner repeat the deletion of a site that is gone', async () => {
    await remove();

    await expect(beginDeletion(bia(), current.id, 'loja')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('repeats without effect or error, and without spending the daily cap', async () => {
    await remove();

    const gone = { state: 'gone', slugs: ['loja'] };
    await expect(beginDeletion(ana(), current.id, 'loja')).resolves.toEqual(gone);
    await expect(beginDeletion(ana(), current.id, 'anything')).resolves.toEqual(gone);
    await finishDeletion(ana(), current.id);

    expect(await count('deleted_slugs')).toBe(1);
    expect(await count('auth_limits')).toBe(1);
  });

  it('forgets a repeat once the reservation is over', async () => {
    await remove();
    clock.now = START + 15 * DAY;

    await expect(beginDeletion(ana(), current.id, 'loja')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('finishes after a failed batch when retried', async () => {
    await exec(
      "create trigger block_delete before delete on sites begin select raise(abort, 'blocked'); end",
    );
    await beginDeletion(ana(), current.id, 'loja');
    await expect(finishDeletion(ana(), current.id)).rejects.toThrow();
    await exec('drop trigger block_delete');

    expect(await count('deleted_slugs')).toBe(0);
    expect(await count('site_drafts')).toBe(1);
    await expect(remove()).resolves.toMatchObject({ state: 'ready' });
    expect(await count('sites')).toBe(0);
    expect(await count('deleted_slugs')).toBe(1);
  });

  it('caps deletions per owner and day', async () => {
    for (let used = 0; used < DELETE_DAILY_LIMIT; used += 1) {
      await beginDeletion(ana(), current.id, 'loja');
    }

    await expect(beginDeletion(ana(), current.id, 'loja')).rejects.toMatchObject({
      code: 'DELETE_DAILY_LIMIT',
    });
    await expect(beginDeletion(bia(), current.id, 'loja')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    clock.now = START + DAY;
    await expect(beginDeletion(ana(), current.id, 'loja')).resolves.toMatchObject({
      state: 'ready',
    });
  });

  it('frees a slot of the three-site limit and only counts existing sites', async () => {
    await create(ana(), 'segunda');
    await create(ana(), 'terceira');
    await expect(create(ana(), 'quarta')).rejects.toMatchObject({ code: 'LIMIT_REACHED' });

    await remove();

    await expect(create(ana(), 'quarta')).resolves.toMatchObject({ slug: 'quarta' });
    expect(await listSites(ana())).toHaveLength(3);
  });
});

const kvWrites = async () =>
  (await DB.prepare('select count from kv_writes').first<{ count: number }>())?.count;

describe('address reservation after deleting', () => {
  it('blocks creating the address for everyone for 15 days, then allows it', async () => {
    await remove();
    const written = await kvWrites();

    for (const context of [ana(), bia()]) {
      clock.now = START + 15 * DAY - 1;
      await expect(create(context, 'loja')).rejects.toMatchObject({ code: 'SLUG_TAKEN' });
    }
    expect(await isSlugFree(bia(), 'loja')).toBe(false);
    expect(await count('sites')).toBe(0);
    expect(await kvWrites()).toBe(written);

    clock.now = START + 15 * DAY;
    expect(await isSlugFree(bia(), 'loja')).toBe(true);
    await expect(create(bia(), 'loja')).resolves.toMatchObject({ slug: 'loja' });
    expect(await count('deleted_slugs')).toBe(0);
  });

  it('blocks changing another site to the address for 15 days, then allows it', async () => {
    const other = await create(bia(), 'outra');
    await remove();

    clock.now = START + 15 * DAY - 1;
    await expect(moveSlug(bia(), other.id, 'loja')).rejects.toMatchObject({
      code: 'SLUG_TAKEN',
    });
    await expect(getSite(bia(), other.id)).resolves.toMatchObject({ slug: 'outra' });

    clock.now = START + 15 * DAY;
    await expect(moveSlug(bia(), other.id, 'loja')).resolves.toMatchObject({ slug: 'loja' });
    expect(await count('deleted_slugs')).toBe(0);
  });

  it('reserves the old addresses that are still held by the site as well', async () => {
    await moveSlug(ana(), current.id, 'nova');

    const begun = await remove(ana(), current.id, 'nova');

    const slugs = begun.state === 'ready' ? [...begun.slugs] : [];
    slugs.sort((a, b) => a.localeCompare(b));
    expect(slugs).toEqual(['loja', 'nova']);
    const reserved = await DB.prepare('select slug, reserved_until from deleted_slugs').all();
    const until = START + 15 * DAY;
    expect(reserved.results).toHaveLength(2);
    expect(reserved.results).toContainEqual({ slug: 'nova', reserved_until: until });
    expect(reserved.results).toContainEqual({ slug: 'loja', reserved_until: until });
    await expect(create(bia(), 'loja')).rejects.toMatchObject({ code: 'SLUG_TAKEN' });
    const again = await beginDeletion(ana(), current.id, 'x');
    expect(again.state === 'gone' && again.slugs).toHaveLength(2);
  });

  it('leaves out old addresses that are free to claim again', async () => {
    await moveSlug(ana(), current.id, 'nova');
    clock.now = START + 30 * DAY;

    await expect(beginDeletion(ana(), current.id, 'nova')).resolves.toEqual({
      state: 'ready',
      slugs: ['nova'],
    });
  });

  it('keeps the address when the site is only unpublished', async () => {
    await expect(isSlugFree(bia(), 'loja')).resolves.toBe(false);
    expect(await count('deleted_slugs')).toBe(0);
  });
});

describe('migration 0004', () => {
  it('only adds a table and keeps existing rows', async () => {
    const { TEST_MIGRATIONS } = env as unknown as {
      TEST_MIGRATIONS: Parameters<typeof applyD1Migrations>[1];
    };
    const migration = TEST_MIGRATIONS.find((entry) => entry.name.startsWith('0004'));
    expect(migration?.name).toContain('deleted_slugs');
    await exec('drop table deleted_slugs');

    await DB.batch((migration?.queries ?? []).map((query) => DB.prepare(query)));

    expect(await count('sites')).toBe(1);
    expect(await count('site_drafts')).toBe(1);
    expect(await count('deleted_slugs')).toBe(0);
  });
});

describe('deleting a site with live subscribers', () => {
  it('refuses with the number of open subscribers, ignoring the canceled ones', async () => {
    await seedSubscriber('s1', current.id, 'active');
    await seedSubscriber('s2', current.id, 'trial');
    await seedSubscriber('s3', current.id, 'canceled');

    await expect(beginDeletion(ana(), current.id, 'loja')).rejects.toMatchObject({
      code: 'LIVE_SUBSCRIBERS',
      count: 2,
    });
    expect(await count('sites')).toBe(1);
  });

  it('counts only the subscribers of that site', async () => {
    const other = await create(ana(), 'outra');
    await seedSubscriber('s1', other.id, 'active');

    expect(await beginDeletion(ana(), current.id, 'loja')).toEqual({
      state: 'ready',
      slugs: ['loja'],
    });
  });

  it('proceeds when acknowledged', async () => {
    await seedSubscriber('s1', current.id, 'past_due');

    const begun = await beginDeletion(ana(), current.id, 'loja', true);

    expect(begun.state).toBe('ready');
  });

  it('keeps hiding the site from another owner behind NOT_FOUND', async () => {
    await seedSubscriber('s1', current.id, 'active');

    await expect(beginDeletion(bia(), current.id, 'loja')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('does not spend the daily allowance on a refusal', async () => {
    await seedSubscriber('s1', current.id, 'active');
    for (let attempt = 0; attempt <= DELETE_DAILY_LIMIT; attempt += 1) {
      await expect(beginDeletion(ana(), current.id, 'loja')).rejects.toMatchObject({
        code: 'LIVE_SUBSCRIBERS',
      });
    }

    await expect(beginDeletion(ana(), current.id, 'loja', true)).resolves.toMatchObject({
      state: 'ready',
    });
  });

  it('counts an unlinked signup only while it is younger than a day', async () => {
    await seedSubscriber('s1', current.id, 'pending', false, START - 2 * DAY);
    await expect(beginDeletion(ana(), current.id, 'loja')).resolves.toMatchObject({
      state: 'ready',
    });

    await seedSubscriber('s2', current.id, 'pending', false, START - DAY / 2);
    await expect(beginDeletion(ana(), current.id, 'loja')).rejects.toMatchObject({
      code: 'LIVE_SUBSCRIBERS',
      count: 1,
    });
  });

  it('refuses at the last step when a subscriber signed up after the first check', async () => {
    const context = ana();
    await beginDeletion(context, current.id, 'loja');
    await seedSubscriber('s1', current.id, 'active');

    await expect(finishDeletion(context, current.id)).rejects.toMatchObject({
      code: 'LIVE_SUBSCRIBERS',
      count: 1,
    });

    expect(await count('sites')).toBe(1);
    expect(await count('site_drafts')).toBe(1);
    expect(await count('deleted_slugs')).toBe(0);
    expect(await count('subscribers')).toBe(1);
  });

  it('finishes when the late subscriber is acknowledged', async () => {
    const context = ana();
    await beginDeletion(context, current.id, 'loja', true);
    await seedSubscriber('s1', current.id, 'active');

    await finishDeletion(context, current.id, true);

    expect(await count('sites')).toBe(0);
    expect(await count('subscribers')).toBe(0);
  });
});
