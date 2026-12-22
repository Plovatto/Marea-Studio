import type { HttpClient } from './client.ts';

export const TURNSTILE_HOST = 'challenges.cloudflare.com';

export async function passesTurnstile(
  http: HttpClient,
  check: { secret: string; token: string; ip: string },
): Promise<boolean> {
  const response = await http(`https://${TURNSTILE_HOST}/turnstile/v0/siteverify`, {
    method: 'POST',
    body: new URLSearchParams({ secret: check.secret, response: check.token, remoteip: check.ip }),
  });
  if (!response.ok) return false;
  const result: unknown = await response.json().catch(() => null);
  return (
    typeof result === 'object' && result !== null && 'success' in result && result.success === true
  );
}
