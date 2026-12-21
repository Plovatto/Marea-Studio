import { postJson, type PostFailure } from '../../lib/post-json.ts';

export type StartResult = { type: 'created' } | PostFailure;

export type Start = (
  requestId: string,
  description: string,
  replace: boolean,
) => Promise<StartResult>;

export const newRequestId = () => crypto.randomUUID().replaceAll('-', '');

export const sendStart =
  (url: string): Start =>
  async (requestId, description, replace) => {
    const result = await postJson<{ siteId: string }>(url, {
      requestId,
      description,
      ...(replace && { replace: true }),
    });
    return result.type === 'ok' ? { type: 'created' } : result;
  };
