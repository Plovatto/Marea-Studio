import { purgeFormMessages } from '@marea/db';
import { appEnv } from '../auth/services.server.ts';

export const PURGE_BATCH = 100;
export const PURGE_BATCHES_PER_RUN = 3;

export async function purgeOldMessages(now: number): Promise<number> {
  const { DB } = appEnv();
  let removed = 0;
  for (let run = 0; run < PURGE_BATCHES_PER_RUN; run += 1) {
    const count = await purgeFormMessages(DB, { now, size: PURGE_BATCH });
    removed += count;
    if (count < PURGE_BATCH) break;
  }
  return removed;
}
