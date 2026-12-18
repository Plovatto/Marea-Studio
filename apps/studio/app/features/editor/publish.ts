import { postJson, type PostFailure } from '../../lib/post-json.ts';

export type Publication = 'never' | 'changed' | 'published';

export type PublishResult = { type: 'published' } | PostFailure;

export type Publish = (rev: number) => Promise<PublishResult>;

type UnpublishResult = PostFailure | { type: 'unpublished' };

export type Unpublish = () => Promise<UnpublishResult>;

type DeleteResult = PostFailure | { type: 'deleted' };

export type DeleteSite = (confirmation: string) => Promise<DeleteResult>;

const DELETE_ATTEMPTS = 4;

async function post(
  url: string,
  payload: object,
): Promise<PostFailure | { type: 'ok'; unfinished: boolean }> {
  const result = await postJson<unknown>(url, payload);
  return result.type === 'ok' ? { type: 'ok', unfinished: result.status === 202 } : result;
}

export const sendPublish =
  (url: string): Publish =>
  async (rev) => {
    const result = await post(url, { rev });
    return result.type === 'ok' ? { type: 'published' } : result;
  };

export const sendUnpublish =
  (url: string): Unpublish =>
  async () => {
    const result = await post(url, {});
    return result.type === 'ok' ? { type: 'unpublished' } : result;
  };

export const sendDelete =
  (url: string): DeleteSite =>
  async (confirm) => {
    for (let attempt = 0; attempt < DELETE_ATTEMPTS; attempt += 1) {
      const result = await post(url, { confirm });
      if (result.type !== 'ok') return result;
      if (!result.unfinished) return { type: 'deleted' };
    }
    return { type: 'refused', error: 'delete.incomplete' };
  };
