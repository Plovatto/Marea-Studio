import type { ErrorCode } from '@marea/i18n';
import { data } from 'react-router';

export interface Failure {
  error: ErrorCode;
  params?: Record<string, string | number>;
}

export const failure = <T extends Failure>(status: number, body: T) => data(body, { status });

export const codeFor = (
  issues: readonly { path: readonly PropertyKey[] }[],
  byField: Readonly<Partial<Record<string, ErrorCode>>>,
): ErrorCode => byField[String(issues[0]?.path[0])] ?? 'request.invalid';
