const DB_ERROR_NAME = 'DbError';

export function failureName(error: unknown): string {
  if (!(error instanceof Error)) return 'unknown';
  if (error.name === DB_ERROR_NAME && 'code' in error && typeof error.code === 'string') {
    return error.code;
  }
  return error.name;
}

export function logFailure(what: string, error: unknown, ...ids: readonly string[]) {
  console.error(what, failureName(error), ...ids);
}
