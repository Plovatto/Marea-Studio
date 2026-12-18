import type { ErrorCode } from '@marea/i18n';

export type Publication = 'never' | 'changed' | 'published';

export type PublishResult =
  | { type: 'published' | 'signedOut' }
  | { type: 'refused'; error: ErrorCode; params?: Record<string, number> };

export type Publish = (rev: number) => Promise<PublishResult>;

type Failure = Exclude<PublishResult, { type: 'published' }>;

type UnpublishResult = Failure | { type: 'unpublished' };

export type Unpublish = () => Promise<UnpublishResult>;

async function post(url: string, payload: object): Promise<Failure | { type: 'ok' }> {
  try {
    const response = await fetch(url, {
      method: 'POST',
      redirect: 'manual',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (response.type === 'opaqueredirect') return { type: 'signedOut' };
    if (response.ok) return { type: 'ok' };
    const { error, params } = await response.json<{
      error: ErrorCode;
      params?: Record<string, number>;
    }>();
    return { type: 'refused', error, ...(params && { params }) };
  } catch {
    return { type: 'refused', error: 'error.unexpected' };
  }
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
