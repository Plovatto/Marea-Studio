import { ERROR_CODES, type ErrorCode } from '@marea/i18n';
import { z } from 'zod';

export type PostFailure =
  | { type: 'signedOut' }
  | {
      type: 'refused';
      error: ErrorCode;
      params?: Record<string, number>;
      unanswered?: true;
    };

type PostResult<T> = PostFailure | { type: 'ok'; status: number; body: T };

const refusalSchema = z.object({
  error: z.enum(ERROR_CODES),
  params: z.record(z.string(), z.number()).optional(),
});

const UNANSWERED: PostFailure = { type: 'refused', error: 'error.unexpected', unanswered: true };

export async function postBody<T>(
  url: string,
  body: BodyInit,
  contentType: string,
): Promise<PostResult<T>> {
  try {
    const response = await fetch(url, {
      method: 'POST',
      redirect: 'manual',
      headers: { 'content-type': contentType },
      body,
    });
    if (response.type === 'opaqueredirect') return { type: 'signedOut' };
    if (response.ok) return { type: 'ok', status: response.status, body: await response.json<T>() };
    const refusal = refusalSchema.safeParse(await response.json());
    if (!refusal.success) return UNANSWERED;
    const { error, params } = refusal.data;
    return { type: 'refused', error, ...(params && { params }) };
  } catch {
    return UNANSWERED;
  }
}

export const postJson = <T>(url: string, payload: object) =>
  postBody<T>(url, JSON.stringify(payload), 'application/json');
