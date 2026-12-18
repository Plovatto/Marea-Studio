import { postJson, type PostFailure } from '../../lib/post-json.ts';

type AddressResult = { type: 'changed'; slug: string } | PostFailure;

export type ChangeSlug = (slug: string) => Promise<AddressResult>;

export const sendAddress =
  (url: string): ChangeSlug =>
  async (slug) => {
    const result = await postJson<{ slug: string }>(url, { slug });
    return result.type === 'ok' ? { type: 'changed', slug: result.body.slug } : result;
  };
