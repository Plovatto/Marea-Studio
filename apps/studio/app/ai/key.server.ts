import { checkGeminiKey, geminiKeySchema, keyTail } from '@marea/ai';
import { decryptSecret, encryptSecret, masterKeySchema } from '@marea/crypto';
import { hasSeenKeyInvite, markKeyInviteSeen, readAiKey, removeAiKey, saveAiKey } from '@marea/db';
import type { ErrorCode } from '@marea/i18n';
import { z } from 'zod';
import { appEnv } from '../auth/services.server.ts';
import { contextFor } from '../sites/context.server.ts';
import { allowKeyCheck } from './limits.server.ts';

const MAX_PASTE = 200;

const connectSchema = z.strictObject({ apiKey: z.string().max(MAX_PASTE) });

const bindingOf = (userId: string) => `ai-key:${userId}`;

const refused = (error: ErrorCode) => ({ ok: false, error }) as const;

function masterKey() {
  const parsed = masterKeySchema.safeParse(appEnv().MASTER_ENCRYPTION_KEY);
  return parsed.success ? parsed.data : null;
}

export async function connectKey(userId: string, input: unknown) {
  const parsed = connectSchema.safeParse(input);
  if (!parsed.success) return refused('request.invalid');
  const apiKey = parsed.data.apiKey.trim();
  const master = masterKey();
  if (!master) return refused('ai.unavailable');
  if (!geminiKeySchema.safeParse(apiKey).success) return refused('ai.key_rejected');
  if (!(await allowKeyCheck(userId))) return refused('request.rate_limited');
  const check = await checkGeminiKey(apiKey);
  if (check === 'rejected') return refused('ai.key_rejected');
  if (check === 'unavailable') return refused('ai.unavailable');
  const ciphertext = await encryptSecret(master, apiKey, bindingOf(userId));
  const last4 = keyTail(apiKey);
  await saveAiKey(contextFor(userId), { ciphertext, last4 });
  return { ok: true, last4 } as const;
}

export async function disconnectKey(userId: string) {
  await removeAiKey(contextFor(userId));
}

export async function keyStatus(userId: string) {
  const stored = await readAiKey(contextFor(userId));
  return stored
    ? ({ connected: true, last4: stored.last4 } as const)
    : ({ connected: false } as const);
}

export async function showKeyInvite(userId: string) {
  const context = contextFor(userId);
  const [stored, seen] = await Promise.all([readAiKey(context), hasSeenKeyInvite(context)]);
  return !stored && !seen;
}

export async function dismissKeyInvite(userId: string) {
  await markKeyInviteSeen(contextFor(userId));
}

export async function resolveGeminiKey(userId: string) {
  const stored = await readAiKey(contextFor(userId));
  const master = masterKey();
  const own =
    stored && master ? await decryptSecret(master, stored.ciphertext, bindingOf(userId)) : null;
  if (own) return { apiKey: own, source: 'own' } as const;
  const shared = appEnv().GEMINI_API_KEY;
  return shared ? ({ apiKey: shared, source: 'platform' } as const) : null;
}
