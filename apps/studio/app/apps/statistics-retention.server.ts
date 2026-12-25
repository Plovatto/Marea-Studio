import { purgeSiteStats } from '@marea/db';
import { appEnv } from '../auth/services.server.ts';
import { purgeInBatches } from './purge-batches.server.ts';

export const purgeOldStatistics = (now: number): Promise<number> =>
  purgeInBatches((size) => purgeSiteStats(appEnv().DB, { now, size }));
