import { openContext } from '@marea/db';
import { appEnv } from '../auth/services.server.ts';

export const contextFor = (userId: string) => openContext({ d1: appEnv().DB, userId });
