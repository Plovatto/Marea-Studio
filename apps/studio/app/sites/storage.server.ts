import { DbError } from '@marea/db';
import { appEnv } from '../auth/services.server.ts';

export async function discardWhenGone(
  keys: string[],
  settle: () => Promise<unknown>,
  bucket: Pick<R2Bucket, 'delete'> = appEnv().BUCKET,
) {
  try {
    await settle();
  } catch (error) {
    if (error instanceof DbError && error.code === 'NOT_FOUND') await bucket.delete(keys);
    throw error;
  }
}
