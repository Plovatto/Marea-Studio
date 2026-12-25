import { expireBookings, purgeBookings } from '@marea/db';
import { appEnv } from '../auth/services.server.ts';
import { purgeInBatches } from './purge-batches.server.ts';

export async function sweepBookings(now: number): Promise<number> {
  const { DB } = appEnv();
  const expired = await purgeInBatches((size) => expireBookings(DB, { now, size }));
  const removed = await purgeInBatches((size) => purgeBookings(DB, { now, size }));
  return expired + removed;
}
