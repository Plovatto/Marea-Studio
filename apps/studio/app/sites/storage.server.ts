import { DbError } from '@marea/db';
import { appEnv } from '../auth/services.server.ts';

export async function discardWhenGone(keys: string[], settle: () => Promise<unknown>) {
  try {
    await settle();
  } catch (error) {
    if (error instanceof DbError && error.code === 'NOT_FOUND') await appEnv().BUCKET.delete(keys);
    throw error;
  }
}
