import { LIMITS } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import {
  purgeExpiredSessions,
  purgeExpiredVerifications,
  purgeStaleInvitations,
} from '../src/index.ts';
import { ana, bia, create, DAY, DB, exec, START, useDatabase } from './setup.ts';

useDatabase();

const NOW = START;
const CUT = NOW - LIMITS.invitationRetentionDays * DAY;

const seedSession = (id: string, userId: string, expiresAt: number) =>
  exec(
    "insert into session (id, user_id, token, expires_at, ip_address, user_agent, created_at, updated_at) values (?, ?, ?, ?, '203.0.113.7', 'agent', 0, 0)",
    id,
    userId,
    `token-${id}`,
    expiresAt,
  );

const seedVerification = (id: string, expiresAt: number) =>
  exec(
    "insert into verification (id, identifier, value, expires_at, created_at, updated_at) values (?, 'ana@example.test', 'code', ?, 0, 0)",
    id,
    expiresAt,
  );

const seedInvitation = (
  siteId: string,
  id: string,
  status: string,
  expiresAt: number,
  createdAt: number,
) =>
  exec(
    "insert into invitation (id, organization_id, email, role, status, expires_at, created_at, inviter_id) values (?, ?, ?, 'equipe', ?, ?, ?, 'ana')",
    id,
    siteId,
    `${id}@example.test`,
    status,
    expiresAt,
    createdAt,
  );

const idsOf = async (table: string) =>
  (await DB.prepare(`select id from ${table} order by id`).all<{ id: string }>()).results.map(
    (row) => row.id,
  );

describe('purging expired sessions', () => {
  it('removes the sessions expired before now and keeps the live ones, to the millisecond', async () => {
    await seedSession('gone', 'ana', NOW - 1);
    await seedSession('edge', 'bia', NOW);
    await seedSession('live', 'ana', NOW + DAY);

    expect(await purgeExpiredSessions(DB, { now: NOW, size: 100 })).toBe(1);
    expect(await idsOf('session')).toEqual(['edge', 'live']);
  });

  it('purges in batches and refuses a size outside 1 to 500', async () => {
    for (const id of ['a', 'b', 'c']) await seedSession(id, 'ana', 1);

    expect(await purgeExpiredSessions(DB, { now: NOW, size: 2 })).toBe(2);
    expect(await purgeExpiredSessions(DB, { now: NOW, size: 2 })).toBe(1);
    expect(await purgeExpiredSessions(DB, { now: NOW, size: 2 })).toBe(0);
    await expect(purgeExpiredSessions(DB, { now: NOW, size: 0 })).rejects.toThrow();
    await expect(purgeExpiredSessions(DB, { now: NOW, size: 501 })).rejects.toThrow();
  });

  it('does nothing on an empty table', async () => {
    expect(await purgeExpiredSessions(DB, { now: NOW, size: 100 })).toBe(0);
  });
});

describe('purging expired verifications', () => {
  it('removes the codes expired before now and keeps the live ones, to the millisecond', async () => {
    await seedVerification('gone', NOW - 1);
    await seedVerification('edge', NOW);
    await seedVerification('live', NOW + DAY);

    expect(await purgeExpiredVerifications(DB, { now: NOW, size: 100 })).toBe(1);
    expect(await idsOf('verification')).toEqual(['edge', 'live']);
  });

  it('purges in batches and refuses a size outside 1 to 500', async () => {
    for (const id of ['a', 'b', 'c']) await seedVerification(id, 1);

    expect(await purgeExpiredVerifications(DB, { now: NOW, size: 2 })).toBe(2);
    expect(await purgeExpiredVerifications(DB, { now: NOW, size: 2 })).toBe(1);
    await expect(purgeExpiredVerifications(DB, { now: NOW, size: 0 })).rejects.toThrow();
    await expect(purgeExpiredVerifications(DB, { now: NOW, size: 501 })).rejects.toThrow();
  });
});

describe('purging old invitations', () => {
  it('keeps pending invitations until they expired more than 30 days ago', async () => {
    const { id } = await create(ana(), 'ana-site');
    await exec(
      "insert into organization (id, name, slug, created_at) values (?, 'Ana', ?, 0)",
      id,
      id,
    );
    await seedInvitation(id, 'open', 'pending', NOW + DAY, 0);
    await seedInvitation(id, 'lapsed', 'pending', CUT + 1, 0);
    await seedInvitation(id, 'edge', 'pending', CUT, 0);
    await seedInvitation(id, 'old', 'pending', CUT - 1, 0);

    expect(await purgeStaleInvitations(DB, { now: NOW, size: 100 })).toBe(1);
    expect(await idsOf('invitation')).toEqual(['edge', 'lapsed', 'open']);
  });

  it('removes answered or canceled invitations created more than 30 days ago', async () => {
    const { id } = await create(ana(), 'ana-site');
    await exec(
      "insert into organization (id, name, slug, created_at) values (?, 'Ana', ?, 0)",
      id,
      id,
    );
    for (const status of ['accepted', 'rejected', 'canceled']) {
      await seedInvitation(id, `${status}-old`, status, NOW + DAY, CUT - 1);
      await seedInvitation(id, `${status}-new`, status, NOW + DAY, CUT);
    }

    expect(await purgeStaleInvitations(DB, { now: NOW, size: 100 })).toBe(3);
    expect(await idsOf('invitation')).toEqual(['accepted-new', 'canceled-new', 'rejected-new']);
  });

  it('purges invitations of every site in batches and refuses a size outside 1 to 500', async () => {
    const first = await create(ana(), 'ana-site');
    const second = await create(bia(), 'bia-site');
    for (const site of [first.id, second.id]) {
      await exec(
        "insert into organization (id, name, slug, created_at) values (?, 'Org', ?, 0)",
        site,
        site,
      );
    }
    await seedInvitation(first.id, 'a', 'canceled', NOW, 0);
    await seedInvitation(second.id, 'b', 'canceled', NOW, 0);
    await seedInvitation(second.id, 'c', 'canceled', NOW, 0);

    expect(await purgeStaleInvitations(DB, { now: NOW, size: 2 })).toBe(2);
    expect(await purgeStaleInvitations(DB, { now: NOW, size: 2 })).toBe(1);
    await expect(purgeStaleInvitations(DB, { now: NOW, size: 0 })).rejects.toThrow();
    await expect(purgeStaleInvitations(DB, { now: NOW, size: 501 })).rejects.toThrow();
  });
});
