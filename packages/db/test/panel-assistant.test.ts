import { describe, expect, it } from 'vitest';
import {
  acceptAssistantNotice,
  ensureSiteOrganization,
  hasAcceptedAssistantNotice,
  readSiteOwnerId,
  removeTeamMember,
} from '../src/index.ts';
import { ana, bia, clock, create, DB, exec, scope, useDatabase } from './setup.ts';

useDatabase();

const OTHER = '01890000-0000-7000-8000-0000000000ff';
const V1 = 1;
const V2 = 2;

async function team() {
  const { id } = await create(ana(), 'ana-site');
  await ensureSiteOrganization(ana(), id);
  await exec(
    "insert into member (id, organization_id, user_id, role, created_at) values ('m-bia', ?, 'bia', 'equipe', 0)",
    id,
  );
  return id;
}

const accepted = (siteId: string, userId: string, version = V1) =>
  hasAcceptedAssistantNotice(scope(), siteId, userId, version);

const accept = (siteId: string, userId: string, version = V1) =>
  acceptAssistantNotice(scope(), siteId, userId, version);

const acceptAndRead = async (siteId: string, userId: string) => [
  await accept(siteId, userId),
  await accepted(siteId, userId),
];

const metadata = async (siteId: string) =>
  (
    await DB.prepare('select metadata from organization where id = ?')
      .bind(siteId)
      .first<{ metadata: string | null }>()
  )?.metadata;

describe('panel assistant notice', () => {
  it('starts not accepted and is accepted per person and site', async () => {
    const id = await team();

    expect(await accepted(id, 'bia')).toBe(false);
    expect(await acceptAndRead(id, 'bia')).toEqual([true, true]);
    expect(await accepted(id, 'ana')).toBe(false);
  });

  it('keeps the first acceptance time of a version and keeps other people', async () => {
    const id = await team();
    clock.now = 1_000;
    await accept(id, 'bia');
    clock.now = 9_000;
    await accept(id, 'bia');
    await accept(id, 'ana');

    expect(JSON.parse((await metadata(id)) ?? '')).toEqual({
      'panelAssistantNotice:bia': { at: 1_000, version: V1 },
      'panelAssistantNotice:ana': { at: 9_000, version: V1 },
    });
  });

  it('asks again when the text of the notice changes and records the new version', async () => {
    const id = await team();
    clock.now = 1_000;
    await accept(id, 'bia');
    clock.now = 5_000;

    expect(await accepted(id, 'bia', V2)).toBe(false);
    expect(await accept(id, 'bia', V2)).toBe(true);

    expect(await accepted(id, 'bia', V2)).toBe(true);
    expect(await accepted(id, 'bia', V1)).toBe(false);
    expect(JSON.parse((await metadata(id)) ?? '')).toEqual({
      'panelAssistantNotice:bia': { at: 5_000, version: V2 },
    });
  });

  it('does not accept for someone who is not a member, nor for another site', async () => {
    const id = await team();
    const { id: other } = await create(bia(), 'bia-site');

    expect(await accept(id, 'stranger')).toBe(false);
    expect(await accept(other, 'ana')).toBe(false);
    expect(await accept(OTHER, 'ana')).toBe(false);
    expect(await accepted(id, 'stranger')).toBe(false);
    expect(await metadata(id)).toBeNull();
  });

  it('rejects ids that could break the key, and treats unreadable metadata as not accepted', async () => {
    const id = await team();

    await expect(accept(id, 'bia"], $.x')).rejects.toThrow();
    expect(await accepted(id, 'bia"], $.x')).toBe(false);
    await exec("update organization set metadata = '{broken' where id = ?", id);
    expect(await accepted(id, 'bia')).toBe(false);
    expect(await acceptAndRead(id, 'bia')).toEqual([true, true]);
    await exec("update organization set metadata = '[1,2]' where id = ?", id);
    expect(await acceptAndRead(id, 'bia')).toEqual([true, true]);
  });

  it('does not count the old format, a bare time, or a value of another shape', async () => {
    const id = await team();
    for (const value of [1_000, 'yes', { at: 1 }, { at: 1, version: 'one' }]) {
      await exec(
        'update organization set metadata = ? where id = ?',
        JSON.stringify({ 'panelAssistantNotice:bia': value }),
        id,
      );

      expect(await accepted(id, 'bia')).toBe(false);
    }
  });

  it('forgets the acceptance when the person is removed from the team', async () => {
    const id = await team();
    await accept(id, 'bia');
    await accept(id, 'ana');

    expect(await removeTeamMember(ana(), id, 'm-bia')).toBe(true);

    expect(await accepted(id, 'bia')).toBe(false);
    expect(await accepted(id, 'ana')).toBe(true);
    await exec(
      "insert into member (id, organization_id, user_id, role, created_at) values ('m-bia2', ?, 'bia', 'equipe', 0)",
      id,
    );
    expect(await accepted(id, 'bia')).toBe(false);
  });
});

describe('site owner lookup', () => {
  it('finds the owner of a site and nothing for a missing one', async () => {
    const { id } = await create(ana(), 'ana-site');

    expect(await readSiteOwnerId(scope(), id)).toBe('ana');
    expect(await readSiteOwnerId(scope(), OTHER)).toBeUndefined();
  });
});
