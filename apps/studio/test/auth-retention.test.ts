import { LIMITS } from '@marea/schema';
import { beforeEach, describe, expect, it } from 'vitest';
import { AUTH_PURGE_HOUR_UTC } from '../app/apps/auth-retention.server.ts';
import { PURGE_BATCH, PURGE_BATCHES_PER_RUN } from '../app/apps/purge-batches.server.ts';
import {
  count,
  ownerOf,
  seedInvitations,
  seedSessions,
  seedVerifications,
  withOrganization,
} from './auth-retention-kit.ts';
import { at, runCron } from './cron-kit.ts';
import { createOwnedSite, withApp } from './setup.ts';

withApp();

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const NOW = Date.UTC(2026, 5, 10, AUTH_PURGE_HOUR_UTC);
const BATCH = PURGE_BATCH * PURGE_BATCHES_PER_RUN;
const RETENTION = LIMITS.invitationRetentionDays * DAY;
const OLD = "id like 'old-%'";

beforeEach(() => {
  at(NOW);
});

describe('purging authentication data in the daily run', () => {
  it('removes expired sessions, expired codes and old invitations, and keeps the live session', async () => {
    const { id } = await createOwnedSite();
    const userId = await ownerOf();
    await withOrganization(id);
    await seedSessions(userId, 3, NOW - 1);
    await seedVerifications(2, NOW - 1);
    await seedInvitations(id, userId, 2, NOW - RETENTION - 1);
    const liveSessions = await count('session', "id not like 'old-%'");

    await runCron(NOW);

    expect(await count('session', OLD)).toBe(0);
    expect(await count('session')).toBe(liveSessions);
    expect(await count('verification', OLD)).toBe(0);
    expect(await count('invitation', OLD)).toBe(0);
  });

  it('keeps data that is still inside its window', async () => {
    const { id } = await createOwnedSite();
    const userId = await ownerOf();
    await withOrganization(id);
    await seedSessions(userId, 2, NOW);
    await seedVerifications(2, NOW);
    await seedInvitations(id, userId, 2, NOW - RETENTION);

    await runCron(NOW);

    expect(await count('session', OLD)).toBe(2);
    expect(await count('verification', OLD)).toBe(2);
    expect(await count('invitation', OLD)).toBe(2);
  });

  it('runs only at the chosen hour', async () => {
    await createOwnedSite();
    await seedSessions(await ownerOf(), 3, NOW - 1);

    await runCron(NOW + HOUR);
    await runCron(NOW - HOUR);
    expect(await count('session', OLD)).toBe(3);

    await runCron(NOW + DAY);
    expect(await count('session', OLD)).toBe(0);
  });

  it('takes a bounded batch per run, finishes over several days and repeating changes nothing', async () => {
    await createOwnedSite();
    await seedSessions(await ownerOf(), BATCH + 50, NOW - 1);

    await runCron(NOW);
    expect(await count('session', OLD)).toBe(50);
    await runCron(NOW + DAY);
    expect(await count('session', OLD)).toBe(0);
    await runCron(NOW + 2 * DAY);
    expect(await count('session', OLD)).toBe(0);
  });
});
