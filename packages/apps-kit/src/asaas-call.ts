import { createHttpClient } from '@marea/http';
import type { AsaasEnvironment } from '@marea/schema';
import type { z } from 'zod';
import { ASAAS_HOSTS, asaasClientHeaders } from './asaas.ts';

export const CALL_TIMEOUT_MS = 8_000;

export interface AsaasAccount {
  apiKey: string;
  environment: AsaasEnvironment;
  fetcher?: typeof fetch | undefined;
}

export type AsaasCallFailure = 'rejected' | 'missing' | 'unavailable';

export class AsaasCallError extends Error {
  readonly reason: AsaasCallFailure;

  constructor(reason: AsaasCallFailure) {
    super(`asaas call ${reason}`);
    this.name = 'AsaasCallError';
    this.reason = reason;
  }
}

export async function asaasCall<T>(
  account: AsaasAccount,
  method: 'POST' | 'PUT' | 'DELETE',
  path: string,
  body: Record<string, unknown> | undefined,
  schema: z.ZodType<T>,
): Promise<T> {
  const host = ASAAS_HOSTS[account.environment];
  const http = createHttpClient([host], account.fetcher, CALL_TIMEOUT_MS);
  const headers: Record<string, string> = asaasClientHeaders(account.apiKey);
  if (body) headers['content-type'] = 'application/json';
  let response: Response;
  try {
    response = await http(`https://${host}${path}`, {
      method,
      headers,
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new AsaasCallError('unavailable');
  }
  if (response.status === 400) throw new AsaasCallError('rejected');
  if (response.status === 404) throw new AsaasCallError('missing');
  if (!response.ok) throw new AsaasCallError('unavailable');
  const parsed = schema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) throw new AsaasCallError('unavailable');
  return parsed.data;
}
