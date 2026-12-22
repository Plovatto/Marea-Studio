import {
  asaasEnvironmentSchema,
  asaasKeySchema,
  asaasKeyTail,
  checkAsaasKey,
} from '@marea/apps-kit';
import { decryptSecret, encryptSecret } from '@marea/crypto';
import { getSite, readAppSecret, removeAppSecret, saveAppSecret } from '@marea/db';
import type { ErrorCode } from '@marea/i18n';
import { z } from 'zod';
import { allowAsaasCheck } from '../ai/limits.server.ts';
import { masterKey } from '../auth/master-key.server.ts';
import { contextFor } from '../sites/context.server.ts';
import { orNotFound, ownedSiteId } from '../sites/json.server.ts';

const MAX_PASTE = 300;

const APP_ID = 'plans';

const connectSchema = z.strictObject({
  apiKey: z.string().max(MAX_PASTE),
  environment: asaasEnvironmentSchema,
});

const bindingOf = (siteId: string) => `app-secret:${siteId}:${APP_ID}`;

const refused = (error: ErrorCode) => ({ ok: false, error }) as const;

export async function connectAsaas(userId: string, rawSiteId: string | undefined, input: unknown) {
  const siteId = ownedSiteId(rawSiteId);
  const parsed = connectSchema.safeParse(input);
  if (!parsed.success) return refused('request.invalid');
  const apiKey = parsed.data.apiKey.trim();
  const { environment } = parsed.data;
  const master = masterKey();
  if (!master) return refused('asaas.unavailable');
  if (!asaasKeySchema.safeParse(apiKey).success) return refused('asaas.key_rejected');
  const context = contextFor(userId);
  return orNotFound(async () => {
    await getSite(context, siteId);
    if (!(await allowAsaasCheck(userId))) return refused('request.rate_limited');
    const check = await checkAsaasKey(apiKey, environment);
    if (check === 'rejected') return refused('asaas.key_rejected');
    if (check === 'unavailable') return refused('asaas.unavailable');
    const ciphertext = await encryptSecret(master, apiKey, bindingOf(siteId));
    const last4 = asaasKeyTail(apiKey);
    await saveAppSecret(context, siteId, APP_ID, { environment, ciphertext, last4 });
    return { ok: true, last4, environment } as const;
  });
}

export async function disconnectAsaas(userId: string, rawSiteId: string | undefined) {
  const siteId = ownedSiteId(rawSiteId);
  const context = contextFor(userId);
  await orNotFound(async () => {
    await getSite(context, siteId);
    await removeAppSecret(context, siteId, APP_ID);
  });
}

export async function asaasStatus(userId: string, rawSiteId: string | undefined) {
  const siteId = ownedSiteId(rawSiteId);
  const context = contextFor(userId);
  return orNotFound(async () => {
    await getSite(context, siteId);
    const stored = await readAppSecret(context, siteId, APP_ID);
    return stored
      ? ({
          siteId,
          connected: true,
          last4: stored.last4,
          environment: asaasEnvironmentSchema.parse(stored.environment),
        } as const)
      : ({ siteId, connected: false } as const);
  });
}

export async function resolveAsaasKey(userId: string, siteId: string) {
  const stored = await readAppSecret(contextFor(userId), siteId, APP_ID);
  const master = masterKey();
  if (!stored || !master) return null;
  const apiKey = await decryptSecret(master, stored.ciphertext, bindingOf(siteId));
  return apiKey
    ? ({ apiKey, environment: asaasEnvironmentSchema.parse(stored.environment) } as const)
    : null;
}
