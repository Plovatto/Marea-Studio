import { describe, expect, it } from 'vitest';
import {
  acceptAssistantNotice,
  ensureSiteOrganization,
  hasAcceptedAssistantNotice,
  readSiteOwnerId,
} from '../src/index.ts';
import { ana, bia, clock, create, DB, exec, scope, useDatabase } from './setup.ts';

useDatabase();

const OTHER = '01890000-0000-7000-8000-0000000000ff';

async function team() {
  const { id } = await create(ana(), 'ana-site');
  await ensureSiteOrganization(ana(), id);
  await exec(
    "insert into member (id, organization_id, user_id, role, created_at) values ('m-bia', ?, 'bia', 'equipe', 0)",
    id,
  );
  return id;
}

const acceptAndRead = async (siteId: string, userId: string) => [
  await acceptAssistantNotice(scope(), siteId, userId),
  await hasAcceptedAssistantNotice(scope(), siteId, userId),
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

    expect(await hasAcceptedAssistantNotice(scope(), id, 'bia')).toBe(false);
    expect(await acceptAndRead(id, 'bia')).toEqual([true, true]);
    expect(await hasAcceptedAssistantNotice(scope(), id, 'ana')).toBe(false);
  });

  it('keeps the first acceptance time when accepted again and keeps other people', async () => {
    const id = await team();
    clock.now = 1_000;
    await acceptAssistantNotice(scope(), id, 'bia');
    clock.now = 9_000;
    await acceptAssistantNotice(scope(), id, 'bia');
    await acceptAssistantNotice(scope(), id, 'ana');

    expect(JSON.parse((await metadata(id)) ?? '')).toEqual({
      'panelAssistantNotice:bia': 1_000,
      'panelAssistantNotice:ana': 9_000,
    });
  });

  it('does not accept for someone who is not a member, nor for another site', async () => {
    const id = await team();
    const { id: other } = await create(bia(), 'bia-site');

    expect(await acceptAssistantNotice(scope(), id, 'stranger')).toBe(false);
    expect(await acceptAssistantNotice(scope(), other, 'ana')).toBe(false);
    expect(await acceptAssistantNotice(scope(), OTHER, 'ana')).toBe(false);
    expect(await hasAcceptedAssistantNotice(scope(), id, 'stranger')).toBe(false);
    expect(await metadata(id)).toBeNull();
  });

  it('rejects ids that could break the key, and treats unreadable metadata as not accepted', async () => {
    const id = await team();

    await expect(acceptAssistantNotice(scope(), id, 'bia"], $.x')).rejects.toThrow();
    expect(await hasAcceptedAssistantNotice(scope(), id, 'bia"], $.x')).toBe(false);
    await exec("update organization set metadata = '{broken' where id = ?", id);
    expect(await hasAcceptedAssistantNotice(scope(), id, 'bia')).toBe(false);
    expect(await acceptAndRead(id, 'bia')).toEqual([true, true]);
    await exec("update organization set metadata = '[1,2]' where id = ?", id);
    expect(await acceptAndRead(id, 'bia')).toEqual([true, true]);
  });

  it('cannot be raised by a value that is not a time', async () => {
    const id = await team();
    await exec(
      'update organization set metadata = ? where id = ?',
      JSON.stringify({ 'panelAssistantNotice:bia': 'yes' }),
      id,
    );

    expect(await hasAcceptedAssistantNotice(scope(), id, 'bia')).toBe(false);
  });
});

describe('site owner lookup', () => {
  it('finds the owner of a site and nothing for a missing one', async () => {
    const { id } = await create(ana(), 'ana-site');

    expect(await readSiteOwnerId(scope(), id)).toBe('ana');
    expect(await readSiteOwnerId(scope(), OTHER)).toBeUndefined();
  });
});
