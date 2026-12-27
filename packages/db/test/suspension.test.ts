import { describe, expect, it } from 'vitest';
import {
  addDomain,
  assertCanPublish,
  assertCanUnpublish,
  assertSiteActive,
  findActiveDomainSite,
  openSiteScope,
  beginDeletion,
  getSite,
  isSiteSuspended,
  listHeldHosts,
  reserveVersion,
  restoreSite,
  suspendSite,
} from '../src/index.ts';
import {
  activeHostnamesSql,
  inlineSql,
  siteBySlugSql,
  suspensionSql,
} from '../src/suspension-sql.ts';
import { ana, bia, clock, create, DAY, DB, exec, moveSlug, START, useSite } from './setup.ts';

const HASH = 'a'.repeat(64);
const MISSING_ID = '01900000-0000-7000-8000-000000000000';
const current = useSite('loja');

const suspend = () => suspendSite(DB, current.id, START);

const total = async (table: string) =>
  (await DB.prepare(`select count(*) as total from ${table}`).first<number>('total')) ?? 0;

describe('site suspension', () => {
  it('starts every site as not suspended', async () => {
    await expect(getSite(ana(), current.id)).resolves.toMatchObject({ suspendedAt: null });
    expect(await isSiteSuspended(DB, current.id)).toBe(false);
  });

  it('suspends once and keeps the first instant when repeated', async () => {
    await expect(suspend()).resolves.toEqual({ changed: true });
    await expect(suspendSite(DB, current.id, START + DAY)).resolves.toEqual({ changed: false });
    await expect(getSite(ana(), current.id)).resolves.toMatchObject({ suspendedAt: START });
    expect(await isSiteSuspended(DB, current.id)).toBe(true);
  });

  it('restores once and is a no-op when the site is not suspended', async () => {
    await expect(restoreSite(DB, current.id)).resolves.toEqual({ changed: false });
    await suspend();
    await expect(restoreSite(DB, current.id)).resolves.toEqual({ changed: true });
    await expect(restoreSite(DB, current.id)).resolves.toEqual({ changed: false });
    expect(await isSiteSuspended(DB, current.id)).toBe(false);
  });

  it.each([0, -1, 1.5, Number.NaN])('rejects the instant %s', async (instant) => {
    await expect(suspendSite(DB, current.id, instant)).rejects.toThrow();
    expect(await isSiteSuspended(DB, current.id)).toBe(false);
  });

  it('answers NOT_FOUND for an unknown site and rejects a malformed id', async () => {
    await expect(suspendSite(DB, MISSING_ID, START)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(restoreSite(DB, MISSING_ID)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(suspendSite(DB, "x' or 1=1 --", START)).rejects.toThrow();
    expect(await isSiteSuspended(DB, MISSING_ID)).toBe(false);
  });

  it('refuses to publish and leaves no version behind', async () => {
    await suspend();
    await expect(reserveVersion(ana(), current.id, 1, HASH)).rejects.toMatchObject({
      code: 'SITE_SUSPENDED',
    });
    await expect(assertCanPublish(ana(), current.id)).rejects.toMatchObject({
      code: 'SITE_SUSPENDED',
    });
    expect(await total('site_versions')).toBe(0);
  });

  it('refuses to unpublish, to add a domain and to verify its site as active', async () => {
    await suspend();
    await expect(assertCanUnpublish(ana(), current.id)).rejects.toMatchObject({
      code: 'SITE_SUSPENDED',
    });
    await expect(assertSiteActive(ana(), current.id)).rejects.toMatchObject({
      code: 'SITE_SUSPENDED',
    });
    await expect(addDomain(ana(), current.id, 'www.loja.com.br')).rejects.toMatchObject({
      code: 'SITE_SUSPENDED',
    });
    expect(await total('domains')).toBe(0);
  });

  it('stops resolving an active custom domain of a suspended site and resolves it after a restore', async () => {
    const scope = openSiteScope({ d1: DB });
    await exec(
      "insert into domains (id, site_id, hostname, state, challenge, verified_at, created_at, updated_at) values ('d1', ?, 'www.loja.com.br', 'active', ?, 1, 1, 1)",
      current.id,
      `marea-${'0'.repeat(32)}`,
    );
    expect(await findActiveDomainSite(scope, 'www.loja.com.br')).toBe(current.id);
    await suspend();
    expect(await findActiveDomainSite(scope, 'www.loja.com.br')).toBeUndefined();
    await restoreSite(DB, current.id);
    expect(await findActiveDomainSite(scope, 'www.loja.com.br')).toBe(current.id);
  });

  it('publishes again after the site is restored', async () => {
    await suspend();
    await restoreSite(DB, current.id);
    await expect(reserveVersion(ana(), current.id, 1, HASH)).resolves.toMatchObject({
      version: 1,
    });
  });

  it('answers NOT_FOUND, not SITE_SUSPENDED, to another owner', async () => {
    await suspend();
    await expect(reserveVersion(bia(), current.id, 1, HASH)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await expect(assertCanPublish(bia(), current.id)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await expect(moveSlug(bia(), current.id, 'novo')).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(beginDeletion(bia(), current.id, 'loja')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('refuses an address change and keeps the slug', async () => {
    await suspend();
    await expect(moveSlug(ana(), current.id, 'novo')).rejects.toMatchObject({
      code: 'SITE_SUSPENDED',
    });
    await expect(moveSlug(ana(), current.id, 'loja')).rejects.toMatchObject({
      code: 'SITE_SUSPENDED',
    });
    await expect(getSite(ana(), current.id)).resolves.toMatchObject({
      slug: 'loja',
      slugChangedAt: null,
    });
  });

  it('refuses deletion, whatever is typed, and keeps every row', async () => {
    await suspend();
    for (const typed of ['loja', 'wrong']) {
      await expect(beginDeletion(ana(), current.id, typed)).rejects.toMatchObject({
        code: 'SITE_SUSPENDED',
      });
    }
    await expect(getSite(ana(), current.id)).resolves.toMatchObject({ slug: 'loja' });
    expect(await total('deleted_slugs')).toBe(0);
  });

  it('keeps suspended sites out of the held address repair', async () => {
    await moveSlug(ana(), current.id, 'novo');
    const other = await create(bia(), 'outra');
    await moveSlug(bia(), other.id, 'segunda');
    expect(await listHeldHosts(DB, clock.now, 10)).toHaveLength(2);
    await suspend();
    const held = await listHeldHosts(DB, clock.now, 10);
    expect(held.map((row) => row.siteId)).toEqual([other.id]);
  });

  it('builds bound statements only from a valid id, slug and instant', () => {
    expect(suspensionSql(current.id, START)).toEqual({
      sql: 'update sites set suspended_at = ? where id = ? and suspended_at is null',
      params: [START, current.id],
    });
    expect(suspensionSql(current.id, null).sql).toContain('suspended_at is not null');
    expect(siteBySlugSql('loja').params).toEqual(['loja']);
    expect(activeHostnamesSql(current.id).params).toEqual([current.id]);
    expect(() => suspensionSql("x' or 1=1 --", START)).toThrow();
    expect(() => suspensionSql(current.id, 0)).toThrow();
    expect(() => siteBySlugSql("loja' or '1'='1")).toThrow();
    expect(() => activeHostnamesSql('x')).toThrow();
  });

  it('inlines values for the operator script, quoting text', () => {
    expect(inlineSql(suspensionSql(current.id, START))).toBe(
      `update sites set suspended_at = ${String(START)} where id = '${current.id}' and suspended_at is null`,
    );
    expect(inlineSql({ sql: 'select ? , ?', params: ["it's", null] })).toBe(
      "select 'it''s' , null",
    );
  });
});
