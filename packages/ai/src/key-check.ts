import { z } from 'zod';
import { createGeminiCaller } from './gemini.ts';
import { refusedProfile, relax, type ModelRequest } from './model.ts';

export const geminiKeySchema = z.string().regex(/^AIza[0-9A-Za-z_-]{35}$/);

export const KEY_TAIL_LENGTH = 4;
const CHECK_TIMEOUT_MS = 10_000;
const CHECK_MODEL = 'gemini-3.5-flash-lite';
const CHECK_REQUEST: ModelRequest = {
  task: 'key_check',
  system: 'Reply with one word.',
  contents: [{ role: 'user', parts: [{ text: 'ok' }] }],
  tools: [],
};

export type KeyCheck = 'ok' | 'rejected' | 'unavailable';

export const keyTail = (apiKey: string) => apiKey.slice(-KEY_TAIL_LENGTH);

export async function checkGeminiKey(apiKey: string, fetcher?: typeof fetch): Promise<KeyCheck> {
  if (!geminiKeySchema.safeParse(apiKey).success) return 'rejected';
  const call = createGeminiCaller({ apiKey, ...(fetcher && { fetcher }) });
  const signal = AbortSignal.timeout(CHECK_TIMEOUT_MS);
  const first = await call(CHECK_MODEL, CHECK_REQUEST, signal);
  const answer = refusedProfile(first, CHECK_REQUEST)
    ? await call(CHECK_MODEL, relax(CHECK_REQUEST), signal)
    : first;
  if (answer.ok) return 'ok';
  return answer.failure.kind === 'key_rejected' ? 'rejected' : 'unavailable';
}
