import { DbError, type DbErrorCode } from '@marea/db';
import type { ErrorCode } from '@marea/i18n';
import { logFailure } from '@marea/worker-kit';

export type DbErrorMap = Partial<Record<DbErrorCode, [number, ErrorCode, Record<string, number>?]>>;

export const refuse = (status: number, error: ErrorCode, params?: Record<string, number>) =>
  Response.json({ error, params }, { status, headers: { 'cache-control': 'no-store' } });

export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export function answerDbError(error: unknown, map: DbErrorMap, what: string, id: string) {
  const known = error instanceof DbError ? map[error.code] : undefined;
  if (known) return refuse(...known);
  logFailure(what, error, id);
  return refuse(500, 'error.unexpected');
}
