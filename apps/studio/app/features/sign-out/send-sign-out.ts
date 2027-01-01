import { z } from 'zod';
import { postJson, type PostFailure } from '../../lib/post-json.ts';

type SignOutResult = { type: 'done' } | Extract<PostFailure, { type: 'refused' }>;

export type SignOut = () => Promise<SignOutResult>;

export const sendSignOut =
  (url: string): SignOut =>
  async () => {
    const result = await postJson(url, {}, z.unknown());
    return result.type === 'refused' ? result : { type: 'done' };
  };
