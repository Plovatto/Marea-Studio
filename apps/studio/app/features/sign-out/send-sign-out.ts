import { z } from 'zod';
import { postJson, type PostFailure } from '../../lib/post-json.ts';

const revokedSchema = z.object({ status: z.literal('revoked') });

type SignOutResult = { type: 'done' } | PostFailure;

export type SignOut = () => Promise<SignOutResult>;

export const sendSignOut =
  (url: string): SignOut =>
  async () => {
    const result = await postJson(url, {}, revokedSchema);
    return result.type === 'ok' ? { type: 'done' } : result;
  };
