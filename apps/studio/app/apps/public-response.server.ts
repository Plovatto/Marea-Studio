import type { ErrorCode } from '@marea/i18n';
import { declaredLength, readTextUpTo } from '../lib/read-up-to.ts';

export const refuse = (status: number, error: ErrorCode) =>
  Response.json({ error }, { status, headers: { 'cache-control': 'no-store' } });

export const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

export async function readBody(request: Request, maxBytes: number): Promise<unknown> {
  if (!request.body && declaredLength(request) <= maxBytes) return null;
  const text = await readTextUpTo(request, maxBytes);
  return text === undefined ? 'too_large' : parseJson(text);
}
