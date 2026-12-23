import { z } from 'zod';
import { createGeminiCaller } from './gemini.ts';

export const geminiKeySchema = z.string().regex(/^AIza[0-9A-Za-z_-]{35}$/);

export const KEY_TAIL_LENGTH = 4;
const CHECK_TIMEOUT_MS = 10_000;
const CHECK_MODEL = 'gemini-3.5-flash-lite';

export type KeyCheck = 'ok' | 'rejected' | 'unavailable';

export const keyTail = (apiKey: string) => apiKey.slice(-KEY_TAIL_LENGTH);

export async function checkGeminiKey(apiKey: string, fetcher?: typeof fetch): Promise<KeyCheck> {
  if (!geminiKeySchema.safeParse(apiKey).success) return 'rejected';
  const answer = await createGeminiCaller({ apiKey, ...(fetcher && { fetcher }) })(
    CHECK_MODEL,
    {
      task: 'key_check',
      system: 'Reply with one word.',
      contents: [{ role: 'user', parts: [{ text: 'ok' }] }],
      tools: [],
    },
    AbortSignal.timeout(CHECK_TIMEOUT_MS),
  );
  if (answer.ok) return 'ok';
  return answer.failure.kind === 'key_rejected' ? 'rejected' : 'unavailable';
}
