import { createHttpClient } from '@marea/http';
import { z } from 'zod';

export const ASAAS_ENVIRONMENTS = ['sandbox', 'production'] as const;

export type AsaasEnvironment = (typeof ASAAS_ENVIRONMENTS)[number];

export const asaasEnvironmentSchema = z.enum(ASAAS_ENVIRONMENTS);

export const ASAAS_HOSTS = {
  sandbox: 'api-sandbox.asaas.com',
  production: 'api.asaas.com',
} as const satisfies Record<AsaasEnvironment, string>;

export const asaasKeySchema = z.string().regex(/^[\x21-\x7E]{20,200}$/);

const KEY_TAIL_LENGTH = 4;
const CHECK_TIMEOUT_MS = 10_000;
const CHECK_PATH = '/v3/finance/balance';
const CLIENT_NAME = 'Marea-Studio/1.0';

export type AsaasKeyCheck = 'ok' | 'rejected' | 'unavailable';

export const asaasSecretBinding = (siteId: string) => `app-secret:${siteId}:plans`;

export const asaasKeyTail = (apiKey: string) => apiKey.slice(-KEY_TAIL_LENGTH);

export const asaasClientHeaders = (apiKey: string) => ({
  access_token: apiKey,
  'user-agent': CLIENT_NAME,
});

const balanceSchema = z.object({ balance: z.number() });

export async function checkAsaasKey(
  apiKey: string,
  environment: AsaasEnvironment,
  fetcher?: typeof fetch,
): Promise<AsaasKeyCheck> {
  if (!asaasKeySchema.safeParse(apiKey).success) return 'rejected';
  const host = ASAAS_HOSTS[environment];
  const http = createHttpClient([host], fetcher, CHECK_TIMEOUT_MS);
  let response: Response;
  try {
    response = await http(`https://${host}${CHECK_PATH}`, {
      method: 'GET',
      headers: asaasClientHeaders(apiKey),
    });
  } catch {
    return 'unavailable';
  }
  if (response.status === 401 || response.status === 403) return 'rejected';
  if (!response.ok) return 'unavailable';
  const body: unknown = await response.json().catch(() => null);
  return balanceSchema.safeParse(body).success ? 'ok' : 'unavailable';
}
