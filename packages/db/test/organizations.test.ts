import { describe, expect, it } from 'vitest';
import {
  ensureSiteOrganization,
  listMemberships,
  readMemberInvitationSite,
  readMembership,
  readTeam,
  removeTeamMember,
} from '../src/index.ts';
import { ana, bia, create, DB, exec, useDatabase } from './setup.ts';

useDatabase();

const addMember = (siteId: string, userId: string, role: string) =>
  exec(
    'insert into member (id, organization_id, user_id, role, created_at) values (?, ?, ?, ?, 0)',
    `m-${userId}`,
    siteId,
    userId,
    role,
  );

describe('site organization', () => {
  it('creates one organization per site with the owner as member, and repeats safely', async () => {
    const { id } = await create(ana(), 'ana-site');
    await ensureSiteOrganization(ana(), id);
    await ensureSiteOrganization(ana(), id);
    const counts = await DB.prepare(
      'select (select count(*) from organization) as orgs, (select count(*) from member) as members',
    ).first<{ orgs: number; members: number }>();
    expect(counts).toEqual({ orgs: 1, members: 1 });
    expect(await readMembership(DB, id, 'ana')).toMatchObject({ role: 'owner', name: 'ana-site' });
  });

  it('answers NOT_FOUND to another owner and writes nothing', async () => {
    const { id } = await create(ana(), 'ana-site');
    await expect(ensureSiteOrganization(bia(), id)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    const row = await DB.prepare('select count(*) as total from organization').first<{
      total: number;
    }>();
    expect(row?.total).toBe(0);
  });

  it('reads membership only for members of that site', async () => {
    const { id } = await create(ana(), 'ana-site');
    await ensureSiteOrganization(ana(), id);
    expect(await readMembership(DB, id, 'bia')).toBeNull();
    await addMember(id, 'bia', 'financeiro');
    expect(await readMembership(DB, id, 'bia')).toMatchObject({ role: 'financeiro' });
    expect(await listMemberships(DB, 'bia')).toEqual([
      { siteId: id, name: 'ana-site', role: 'financeiro' },
    ]);
  });

  it('rejects an unknown role and a second membership of the same person', async () => {
    const { id } = await create(ana(), 'ana-site');
    await ensureSiteOrganization(ana(), id);
    await expect(addMember(id, 'bia', 'admin')).rejects.toThrow();
    await addMember(id, 'bia', 'equipe');
    await expect(addMember(id, 'bia', 'financeiro')).rejects.toThrow();
  });

  it('lists the team and pending invitations for the owner only', async () => {
    const { id } = await create(ana(), 'ana-site');
    await ensureSiteOrganization(ana(), id);
    await addMember(id, 'bia', 'equipe');
    await exec(
      "insert into invitation (id, organization_id, email, role, status, expires_at, created_at, inviter_id) values ('i1', ?, 'x@example.test', 'financeiro', 'pending', 10, 0, 'ana'), ('i2', ?, 'y@example.test', 'equipe', 'canceled', 10, 0, 'ana')",
      id,
      id,
    );
    const team = await readTeam(ana(), id);
    expect(team.members.map((entry) => entry.role)).toEqual(['owner', 'equipe']);
    expect(team.invitations.map((entry) => entry.id)).toEqual(['i1']);
    await expect(readTeam(bia(), id)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('allows one pending invitation per e-mail and site', async () => {
    const { id } = await create(ana(), 'ana-site');
    await ensureSiteOrganization(ana(), id);
    const insert = (key: string) =>
      exec(
        "insert into invitation (id, organization_id, email, role, status, expires_at, created_at, inviter_id) values (?, ?, 'x@example.test', 'equipe', 'pending', 10, 0, 'ana')",
        key,
        id,
      );
    await insert('i1');
    await expect(insert('i2')).rejects.toThrow();
  });

  it('removes a member but never the owner, and only for the site owner', async () => {
    const { id } = await create(ana(), 'ana-site');
    await ensureSiteOrganization(ana(), id);
    await addMember(id, 'bia', 'equipe');
    await expect(removeTeamMember(bia(), id, 'm-bia')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    expect(await removeTeamMember(ana(), id, 'm-ana')).toBe(false);
    expect(await removeTeamMember(ana(), id, 'm-bia')).toBe(true);
    expect(await removeTeamMember(ana(), id, 'm-bia')).toBe(false);
    expect(await readMembership(DB, id, 'bia')).toBeNull();
  });

  it('drops the organization, members and invitations with the site', async () => {
    const { id } = await create(ana(), 'ana-site');
    await ensureSiteOrganization(ana(), id);
    await addMember(id, 'bia', 'equipe');
    await exec('delete from sites where id = ?', id);
    const row = await DB.prepare(
      'select (select count(*) from organization) + (select count(*) from member) as total',
    ).first<{ total: number }>();
    expect(row?.total).toBe(0);
  });

  it('finds the site of an invitation only for a member with the invited e-mail', async () => {
    const { id } = await create(ana(), 'ana-site');
    await ensureSiteOrganization(ana(), id);
    await addMember(id, 'bia', 'equipe');
    await exec(
      "insert into invitation (id, organization_id, email, role, status, expires_at, created_at, inviter_id) values ('i1', ?, 'bia@example.test', 'equipe', 'accepted', 10, 0, 'ana')",
      id,
    );
    const bia = { id: 'bia', email: 'Bia@Example.test' };
    expect(await readMemberInvitationSite(DB, 'i1', bia)).toBe(id);
    expect(
      await readMemberInvitationSite(DB, 'i1', { id: 'ana', email: 'ana@example.test' }),
    ).toBeNull();
    expect(
      await readMemberInvitationSite(DB, 'i1', { id: 'bia', email: 'x@example.test' }),
    ).toBeNull();
    expect(await readMemberInvitationSite(DB, 'other', bia)).toBeNull();
  });
});
