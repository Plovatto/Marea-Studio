import { slugFormatSchema } from '@marea/schema';
import { z } from 'zod';
import { postJson, type PostFailure } from '../../lib/post-json.ts';

const addressAnswerSchema = z.object({ slug: slugFormatSchema });

type AddressResult = { type: 'changed'; slug: string } | PostFailure;

export type ChangeSlug = (slug: string) => Promise<AddressResult>;

export const sendAddress =
  (url: string): ChangeSlug =>
  async (slug) => {
    const result = await postJson(url, { slug }, addressAnswerSchema);
    return result.type === 'ok' ? { type: 'changed', slug: result.body.slug } : result;
  };
