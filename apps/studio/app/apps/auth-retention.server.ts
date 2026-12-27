import { purgeExpiredSessions, purgeExpiredVerifications, purgeStaleInvitations } from '@marea/db';
import { appEnv } from '../auth/services.server.ts';
import { purgeInBatches } from './purge-batches.server.ts';

export const AUTH_PURGE_HOUR_UTC = 3;

export async function purgeAuthData(now: number): Promise<number> {
  if (new Date(now).getUTCHours() !== AUTH_PURGE_HOUR_UTC) return 0;
  const { DB } = appEnv();
  const sessions = await purgeInBatches((size) => purgeExpiredSessions(DB, { now, size }));
  const verifications = await purgeInBatches((size) =>
    purgeExpiredVerifications(DB, { now, size }),
  );
  const invitations = await purgeInBatches((size) => purgeStaleInvitations(DB, { now, size }));
  return sessions + verifications + invitations;
}
