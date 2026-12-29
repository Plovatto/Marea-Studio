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

export async function postBody<Answer extends z.ZodType>(
  url: string,
  body: BodyInit,
  contentType: string,
  answer: Answer,
): Promise<PostResult<z.output<Answer>>> {
  try {
    const response = await fetch(url, {
      method: 'POST',
      redirect: 'manual',
      headers: { 'content-type': contentType },
      body,
    });
    if (response.type === 'opaqueredirect') return { type: 'signedOut' };
    if (response.ok) {
      const parsed = answer.safeParse(await response.json());
      return parsed.success
        ? { type: 'ok', status: response.status, body: parsed.data }
        : UNANSWERED;
    }
    const refusal = refusalSchema.safeParse(await response.json());
    if (!refusal.success) return UNANSWERED;
    const { error, params } = refusal.data;
    return { type: 'refused', error, ...(params && { params }) };
  } catch {
    return UNANSWERED;
  }
}

export const postJson = <Answer extends z.ZodType>(url: string, payload: object, answer: Answer) =>
  postBody(url, JSON.stringify(payload), 'application/json', answer);
