import type { HttpClient } from './client.ts';

export const TURNSTILE_HOST = 'challenges.cloudflare.com';

interface TurnstileCheck {
  secret: string;
  token: string;
  ip: string;
  hostname?: string;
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
  return check.hostname === undefined || field(result, 'hostname') === check.hostname;
}
