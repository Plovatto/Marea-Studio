import { DNS_OVER_HTTPS_HOST, type HttpClient } from '@marea/http';
import { challengeNameOf } from '@marea/schema';
import { z } from 'zod';
import { ProviderUnavailable } from './provider.server.ts';

const TXT = 16;

const answer = z.looseObject({
  Status: z.number(),
  Answer: z
    .array(z.looseObject({ type: z.number(), data: z.string().max(2000) }))
    .max(100)
    .optional(),
});

const unquoted = (data: string) => data.replaceAll('"', '').replaceAll(' ', '');

export async function hasChallenge(http: HttpClient, hostname: string, token: string) {
  const query = new URLSearchParams({ name: challengeNameOf(hostname), type: 'TXT' });
  const response = await http(`https://${DNS_OVER_HTTPS_HOST}/dns-query?${query.toString()}`, {
    headers: { accept: 'application/dns-json' },
  }).catch(() => {
    throw new ProviderUnavailable();
  });
  const parsed = answer.safeParse(await response.json().catch(() => null));
  if (!response.ok || !parsed.success || parsed.data.Status === 2) throw new ProviderUnavailable();
  return (parsed.data.Answer ?? []).some(
    (record) => record.type === TXT && unquoted(record.data) === token,
  );
}
