import type { HttpClient } from './client.ts';

export const TURNSTILE_HOST = 'challenges.cloudflare.com';

const TEST_SECRETS = new Set([
  '1x0000000000000000000000000000000AA',
  '2x0000000000000000000000000000000AA',
  '3x0000000000000000000000000000000AA',
]);

export const isTurnstileTestSecret = (secret: string) => TEST_SECRETS.has(secret);

interface TurnstileCheck {
  secret: string;
  token: string;
  ip: string;
  hostname?: string;
  action?: string;
  cdata?: string;
}

const field = (result: unknown, name: string): unknown =>
  typeof result === 'object' && result !== null && name in result
    ? (result as Record<string, unknown>)[name]
    : undefined;

export async function passesTurnstile(http: HttpClient, check: TurnstileCheck): Promise<boolean> {
  const response = await http(`https://${TURNSTILE_HOST}/turnstile/v0/siteverify`, {
    method: 'POST',
    body: new URLSearchParams({ secret: check.secret, response: check.token, remoteip: check.ip }),
  });
  if (!response.ok) return false;
  const result: unknown = await response.json().catch(() => null);
  if (field(result, 'success') !== true) return false;
  if (isTurnstileTestSecret(check.secret)) return true;
  const expected = [
    ['hostname', check.hostname],
    ['action', check.action],
    ['cdata', check.cdata],
  ] as const;
  return expected.every(([name, value]) => value === undefined || field(result, name) === value);
}
