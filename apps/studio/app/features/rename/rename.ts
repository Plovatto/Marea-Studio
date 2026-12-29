import { siteNameSchema } from '@marea/schema';
import { z } from 'zod';
import { postJson, type PostFailure } from '../../lib/post-json.ts';

const renameAnswerSchema = z.object({ name: siteNameSchema });

type RenameResult = { type: 'renamed'; name: string } | PostFailure;

export type Rename = (name: string) => Promise<RenameResult>;

export const sendRename =
  (url: string): Rename =>
  async (name) => {
    const result = await postJson(url, { name }, renameAnswerSchema);
    return result.type === 'ok' ? { type: 'renamed', name: result.body.name } : result;
  };
