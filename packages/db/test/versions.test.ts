import { describe, expect, it } from 'vitest';
import {
  assertCanPublish,
  assertCanUnpublish,
  findLiveVersion,
  getSite,
  listVersions,
  markVersionLive,
  PUBLISH_COOLDOWN_MS,
  PUBLISH_DAILY_LIMIT,
  reserveVersion,
  saveDraft,
  UNPUBLISH_DAILY_LIMIT,
  unpublishSite,
} from '../src/index.ts';
import { ana, bia, clock, DAY, exec, site, START, useSite } from './setup.ts';

const HASH = 'a'.repeat(64);
const current = useSite('loja');

describe('versions', () => {
  it('reserves one pending version per draft rev', async () => {
    const [first, again] = await Promise.all([
      reserveVersion(ana(), current.id, 1, HASH),
      reserveVersion(ana(), current.id, 1, HASH),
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

  it('refuses a second rev reserved inside the cooldown', async () => {
    await saveDraft(ana(), current.id, site, 1);
    const results = await Promise.allSettled([
      reserveVersion(ana(), current.id, 1, HASH),
      reserveVersion(ana(), current.id, 2, HASH),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.find((result) => result.status === 'rejected')).toMatchObject({
      reason: { code: 'PUBLISH_TOO_SOON' },
    });
    expect(await listVersions(ana(), current.id)).toHaveLength(1);
  });

  it('accepts the next version once the cooldown has passed', async () => {
    await reserveVersion(ana(), current.id, 1, HASH);
    await saveDraft(ana(), current.id, site, 1);

    clock.now += PUBLISH_COOLDOWN_MS - 1;
    await expect(reserveVersion(ana(), current.id, 2, HASH)).rejects.toMatchObject({
      code: 'PUBLISH_TOO_SOON',
    });
    clock.now += 1;

    expect(await reserveVersion(ana(), current.id, 2, HASH)).toMatchObject({ version: 2 });
  });

  it('stops at the daily limit until the next UTC day', async () => {
    for (let rev = 1; rev <= PUBLISH_DAILY_LIMIT; rev += 1) {
      await reserveVersion(ana(), current.id, rev, HASH);
      await saveDraft(ana(), current.id, site, rev);
      clock.now += PUBLISH_COOLDOWN_MS;
    }
    const next = PUBLISH_DAILY_LIMIT + 1;

    await expect(reserveVersion(ana(), current.id, next, HASH)).rejects.toMatchObject({
      code: 'PUBLISH_DAILY_LIMIT',
    });
    clock.now = START + DAY;

    expect(await reserveVersion(ana(), current.id, next, HASH)).toMatchObject({ version: next });
  });

  it('checks the cooldown and the daily limit before any work is spent', async () => {
    await expect(assertCanPublish(ana(), current.id)).resolves.toBeUndefined();
    await reserveVersion(ana(), current.id, 1, HASH);
    await expect(assertCanPublish(ana(), current.id)).rejects.toMatchObject({
      code: 'PUBLISH_TOO_SOON',
    });
    clock.now += PUBLISH_COOLDOWN_MS + 1;
    await expect(assertCanPublish(ana(), current.id)).resolves.toBeUndefined();
    await exec(
      `with recursive n(i) as (select 2 union all select i + 1 from n where i < ?)
      insert into site_versions (site_id, version, r2_prefix, published_at, published_by, draft_rev, content_hash, state)
      select ?, i, 'sites/' || ? || '/v' || i || '/', ?, 'ana', i, ?, 'live' from n`,
      PUBLISH_DAILY_LIMIT,
      current.id,
      current.id,
      START + 1000,
      HASH,
    );
    clock.now += PUBLISH_COOLDOWN_MS;
    await expect(assertCanPublish(ana(), current.id)).rejects.toMatchObject({
      code: 'PUBLISH_DAILY_LIMIT',
    });
  });

  it('finds the newest live version only', async () => {
    expect(await findLiveVersion(ana(), current.id)).toBeUndefined();
    await reserveVersion(ana(), current.id, 1, HASH);
    expect(await findLiveVersion(ana(), current.id)).toBeUndefined();
    await markVersionLive(ana(), current.id, 1);

    expect(await findLiveVersion(ana(), current.id)).toMatchObject({ contentHash: HASH });
    expect(await findLiveVersion(bia(), current.id)).toBeUndefined();
  });

  it.each(['', 'A'.repeat(64), 'a'.repeat(63)])('rejects the hash "%s"', async (hash) => {
    await expect(reserveVersion(ana(), current.id, 1, hash)).rejects.toThrow();
  });

  it('rejects a draft rev that does not exist yet', async () => {
    await expect(reserveVersion(ana(), current.id, 2, HASH)).rejects.toMatchObject({
      code: 'CONFLICT',
    });
    await expect(reserveVersion(ana(), current.id, 0, HASH)).rejects.toThrow();
  });

  it('publishes the site when a version goes live, once', async () => {
    await reserveVersion(ana(), current.id, 1, HASH);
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
    await reserveVersion(ana(), current.id, 1, HASH);
    await expect(reserveVersion(bia(), current.id, 1, HASH)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await expect(markVersionLive(bia(), current.id, 1)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    expect(await listVersions(bia(), current.id)).toEqual([]);
    expect(await getSite(ana(), current.id)).toMatchObject({ status: 'draft' });
  });

  it('takes the site back to draft and keeps the versions, repeating without effect', async () => {
    await reserveVersion(ana(), current.id, 1, HASH);
    await markVersionLive(ana(), current.id, 1);
    clock.now += PUBLISH_COOLDOWN_MS + 1;

    await unpublishSite(ana(), current.id, await assertCanUnpublish(ana(), current.id));
    await unpublishSite(ana(), current.id, await assertCanUnpublish(ana(), current.id));

    expect(await getSite(ana(), current.id)).toMatchObject({ status: 'draft' });
    expect(await findLiveVersion(ana(), current.id)).toBeUndefined();
    expect(await listVersions(ana(), current.id)).toMatchObject([{ version: 1, state: 'pending' }]);
    await markVersionLive(ana(), current.id, 1);
    expect(await getSite(ana(), current.id)).toMatchObject({ status: 'published' });
  });

  it('allows unpublishing a draft and refuses another owner', async () => {
    await expect(assertCanUnpublish(ana(), current.id)).resolves.toBeUndefined();
    await expect(assertCanUnpublish(bia(), current.id)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await reserveVersion(ana(), current.id, 1, HASH);
    await markVersionLive(ana(), current.id, 1);
    clock.now += PUBLISH_COOLDOWN_MS + 1;
    const seen = await assertCanUnpublish(ana(), current.id);

    await expect(unpublishSite(bia(), current.id, seen)).rejects.toMatchObject({
      code: 'CONFLICT',
    });

    expect(await getSite(ana(), current.id)).toMatchObject({ status: 'published' });
    expect(await findLiveVersion(ana(), current.id)).toMatchObject({ contentHash: HASH });
  });

  it('refuses to unpublish inside the cooldown of the last publication', async () => {
    await reserveVersion(ana(), current.id, 1, HASH);
    await markVersionLive(ana(), current.id, 1);

    await expect(assertCanUnpublish(ana(), current.id)).rejects.toMatchObject({
      code: 'UNPUBLISH_TOO_SOON',
    });
    clock.now += PUBLISH_COOLDOWN_MS + 1;
    const seen = await assertCanUnpublish(ana(), current.id);
    await unpublishSite(ana(), current.id, seen);
    await markVersionLive(ana(), current.id, 1);

    await expect(assertCanUnpublish(ana(), current.id)).rejects.toMatchObject({
      code: 'UNPUBLISH_TOO_SOON',
    });
  });

  it('caps unpublishing per site and UTC day, then starts again the next day', async () => {
    await reserveVersion(ana(), current.id, 1, HASH);
    for (let cycle = 0; cycle < UNPUBLISH_DAILY_LIMIT; cycle += 1) {
      await markVersionLive(ana(), current.id, 1);
      clock.now += PUBLISH_COOLDOWN_MS + 1;
      await unpublishSite(ana(), current.id, await assertCanUnpublish(ana(), current.id));
    }
    await markVersionLive(ana(), current.id, 1);
    clock.now += PUBLISH_COOLDOWN_MS + 1;

    await expect(assertCanUnpublish(ana(), current.id)).rejects.toMatchObject({
      code: 'UNPUBLISH_DAILY_LIMIT',
    });
    clock.now = START + DAY;

    expect(await assertCanUnpublish(ana(), current.id)).toMatchObject({ version: 1 });
  });

  it('does not demote a publication that changed after it was seen', async () => {
    await reserveVersion(ana(), current.id, 1, HASH);
    await markVersionLive(ana(), current.id, 1);
    clock.now += PUBLISH_COOLDOWN_MS + 1;
    const seen = await assertCanUnpublish(ana(), current.id);
    await saveDraft(ana(), current.id, site, 1);
    await reserveVersion(ana(), current.id, 2, 'b'.repeat(64));
    await markVersionLive(ana(), current.id, 2);

    await expect(unpublishSite(ana(), current.id, seen)).rejects.toMatchObject({
      code: 'CONFLICT',
    });

    expect(await getSite(ana(), current.id)).toMatchObject({ status: 'published' });
    expect(await findLiveVersion(ana(), current.id)).toMatchObject({ version: 2 });
  });

  it('demotes every live version when the newest one is the one seen', async () => {
    await reserveVersion(ana(), current.id, 1, HASH);
    await markVersionLive(ana(), current.id, 1);
    clock.now += PUBLISH_COOLDOWN_MS + 1;
    await saveDraft(ana(), current.id, site, 1);
    await reserveVersion(ana(), current.id, 2, 'b'.repeat(64));
    await markVersionLive(ana(), current.id, 2);
    clock.now += PUBLISH_COOLDOWN_MS + 1;

    await unpublishSite(ana(), current.id, await assertCanUnpublish(ana(), current.id));

    expect(await listVersions(ana(), current.id)).toMatchObject([
      { version: 2, state: 'pending' },
      { version: 1, state: 'pending' },
    ]);
    expect(await getSite(ana(), current.id)).toMatchObject({ status: 'draft' });
  });

  it('rejects a prefix that does not match the row', async () => {
    await reserveVersion(ana(), current.id, 1, HASH);
    await expect(exec("update site_versions set r2_prefix = 'sites/x/v1/'")).rejects.toThrow(
      /CHECK/,
    );
  });
});
