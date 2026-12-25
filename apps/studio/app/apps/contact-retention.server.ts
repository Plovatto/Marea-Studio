import { purgeFormMessages } from '@marea/db';
import { appEnv } from '../auth/services.server.ts';
import { purgeInBatches } from './purge-batches.server.ts';

export const purgeOldMessages = (now: number): Promise<number> =>
  purgeInBatches((size) => purgeFormMessages(appEnv().DB, { now, size }));
