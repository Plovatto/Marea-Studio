import { purgeExpiredSessions, purgeExpiredVerifications, purgeStaleInvitations } from '@marea/db';
import { appEnv } from '../auth/services.server.ts';
import { PURGE_BATCH, PURGE_BATCHES_PER_RUN, purgeInBatches } from './purge-batches.server.ts';

export const AUTH_PURGE_HOUR_UTC = 3;

const BACKLOG_SIGNAL = PURGE_BATCH * PURGE_BATCHES_PER_RUN;

type Purge = (db: D1Database, input: { now: number; size: number }) => Promise<number>;

const KINDS: [string, Purge][] = [
  ['sessions', purgeExpiredSessions],
  ['verifications', purgeExpiredVerifications],
  ['invitations', purgeStaleInvitations],
];

export async function purgeAuthData(now: number): Promise<number> {
  if (new Date(now).getUTCHours() !== AUTH_PURGE_HOUR_UTC) return 0;
  const { DB } = appEnv();
  const results = await Promise.allSettled(
    KINDS.map(([, purge]) => purgeInBatches((size) => purge(DB, { now, size }))),
  );
  let removed = 0;
  results.forEach((result, index) => {
    const kind = KINDS[index]?.[0] ?? '';
    if (result.status === 'rejected') {
      const failure: unknown = result.reason;
      console.error('auth purge failed', kind, failure instanceof Error ? failure.name : 'unknown');
      return;
    }
    removed += result.value;
    if (result.value >= BACKLOG_SIGNAL) console.warn('auth purge backlog', kind, result.value);
  });
  return removed;
}
