import type { ErrorCode } from '@marea/i18n';

export type Publication = 'never' | 'changed' | 'published';

export type PublishResult =
  | { type: 'published' | 'signedOut' }
  | { type: 'refused'; error: ErrorCode; params?: Record<string, number> };

export type Publish = (rev: number) => Promise<PublishResult>;

export type Failure = Exclude<PublishResult, { type: 'published' }>;

type UnpublishResult = Failure | { type: 'unpublished' };

export type Unpublish = () => Promise<UnpublishResult>;

type DeleteResult = Failure | { type: 'deleted' };

export type DeleteSite = (confirmation: string) => Promise<DeleteResult>;

const DELETE_ATTEMPTS = 4;

export async function postTo(
  url: string,
  body: BodyInit,
  contentType: string,
): Promise<Failure | { type: 'ok'; response: Response }> {
  try {
    const response = await fetch(url, {
      method: 'POST',
      redirect: 'manual',
      headers: { 'content-type': contentType },
      body,
    });
    if (response.type === 'opaqueredirect') return { type: 'signedOut' };
    if (response.ok) return { type: 'ok', response };
    const { error, params } = await response.json<{
      error: ErrorCode;
      params?: Record<string, number>;
    }>();
    return { type: 'refused', error, ...(params && { params }) };
  } catch {
    return { type: 'refused', error: 'error.unexpected' };
  }
}

async function post(
  url: string,
  payload: object,
): Promise<Failure | { type: 'ok'; unfinished: boolean }> {
  const result = await postTo(url, JSON.stringify(payload), 'application/json');
  return result.type === 'ok' ? { type: 'ok', unfinished: result.response.status === 202 } : result;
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
