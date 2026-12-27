import { LIMITS } from '@marea/schema';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
import { createOwnedSite, DB, withApp } from './setup.ts';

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

afterEach(() => {
  vi.restoreAllMocks();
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

describe('failures and backlog in the daily run', () => {
  it('keeps purging the other kinds when one fails, and logs only the kind and the error class', async () => {
    const failed = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { id } = await createOwnedSite();
    const userId = await ownerOf();
    await withOrganization(id);
    await seedSessions(userId, 2, NOW - 1);
    await seedVerifications(2, NOW - 1);
    await seedInvitations(id, userId, 2, NOW - RETENTION - 1);
    await DB.exec('alter table verification rename to verification_away');

    try {
      await runCron(NOW);
    } finally {
      await DB.exec('alter table verification_away rename to verification');
    }

    expect(await count('session', OLD)).toBe(0);
    expect(await count('invitation', OLD)).toBe(0);
    expect(await count('verification', OLD)).toBe(2);
    expect(failed.mock.calls.filter(([first]) => first === 'auth purge failed')).toEqual([
      ['auth purge failed', 'verifications', 'Error'],
    ]);
  });

  it('logs the kind and the count once when a kind fills its whole run', async () => {
    const backlog = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await createOwnedSite();
    await seedSessions(await ownerOf(), BATCH, NOW - 1);

    await runCron(NOW);

    expect(backlog).toHaveBeenCalledTimes(1);
    expect(backlog).toHaveBeenCalledWith('auth purge backlog', 'sessions', BATCH);
  });

  it('stays quiet when a run drains less than a full run', async () => {
    const backlog = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await createOwnedSite();
    await seedSessions(await ownerOf(), BATCH - 1, NOW - 1);

    await runCron(NOW);

    expect(backlog).not.toHaveBeenCalled();
  });
});
