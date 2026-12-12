import { describe, expect, it } from 'vitest';
import { getSite, listVersions, markVersionLive, reserveVersion, saveDraft } from '../src/index.ts';
import { ana, bia, exec, site, useSite } from './setup.ts';

const current = useSite('loja');

describe('versions', () => {
  it('reserves one pending version per draft rev', async () => {
    const [first, again] = await Promise.all([
      reserveVersion(ana(), current.id, 1),
      reserveVersion(ana(), current.id, 1),
    ]);
    expect(first).toEqual(again);
    expect(first).toMatchObject({
      version: 1,
      state: 'pending',
      publishedBy: 'ana',
      r2Prefix: `sites/${current.id}/v1/`,
    });
    expect(await listVersions(ana(), current.id)).toHaveLength(1);
  });

  it('gives distinct numbers to parallel reservations', async () => {
    await saveDraft(ana(), current.id, site, 1);
    const versions = await Promise.all([
      reserveVersion(ana(), current.id, 1),
      reserveVersion(ana(), current.id, 2),
    ]);
    expect(new Set(versions.map((entry) => entry.version))).toEqual(new Set([1, 2]));
  });

  it('rejects a draft rev that does not exist yet', async () => {
    await expect(reserveVersion(ana(), current.id, 2)).rejects.toMatchObject({ code: 'CONFLICT' });
    await expect(reserveVersion(ana(), current.id, 0)).rejects.toThrow();
  });

  it('publishes the site when a version goes live, once', async () => {
    await reserveVersion(ana(), current.id, 1);
    await markVersionLive(ana(), current.id, 1);
    await markVersionLive(ana(), current.id, 1);
    expect(await listVersions(ana(), current.id)).toMatchObject([{ state: 'live' }]);
    expect(await getSite(ana(), current.id)).toMatchObject({ status: 'published' });
  });

  it('does not publish without the version', async () => {
    await expect(markVersionLive(ana(), current.id, 1)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    expect(await getSite(ana(), current.id)).toMatchObject({ status: 'draft' });
  });

  it('hides versions from another owner', async () => {
    await reserveVersion(ana(), current.id, 1);
    await expect(reserveVersion(bia(), current.id, 1)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(markVersionLive(bia(), current.id, 1)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    expect(await listVersions(bia(), current.id)).toEqual([]);
    expect(await getSite(ana(), current.id)).toMatchObject({ status: 'draft' });
  });

  it('rejects a prefix that does not match the row', async () => {
    await reserveVersion(ana(), current.id, 1);
    await expect(exec("update site_versions set r2_prefix = 'sites/x/v1/'")).rejects.toThrow(
      /CHECK/,
    );
  });
});
