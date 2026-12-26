import { DbError } from '@marea/db';

export function errorName(error: unknown) {
  if (error instanceof DbError) return error.code;
  return error instanceof Error ? error.name : 'unknown';
}
