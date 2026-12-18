import type { ErrorCode } from '@marea/i18n';

export type PostFailure =
  { type: 'signedOut' } | { type: 'refused'; error: ErrorCode; params?: Record<string, number> };

type PostResult<T> = PostFailure | { type: 'ok'; status: number; body: T };

export async function postJson<T>(url: string, payload: object): Promise<PostResult<T>> {
  try {
    const response = await fetch(url, {
      method: 'POST',
      redirect: 'manual',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (response.type === 'opaqueredirect') return { type: 'signedOut' };
    if (response.ok) return { type: 'ok', status: response.status, body: await response.json<T>() };
    const { error, params } = await response.json<{
      error: ErrorCode;
      params?: Record<string, number>;
    }>();
    return { type: 'refused', error, ...(params && { params }) };
  } catch {
    return { type: 'refused', error: 'error.unexpected' };
  }
}
