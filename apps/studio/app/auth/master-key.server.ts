import { masterKeySchema } from '@marea/crypto';
import { appEnv } from './services.server.ts';

export function masterKey() {
  const parsed = masterKeySchema.safeParse(appEnv().MASTER_ENCRYPTION_KEY);
  return parsed.success ? parsed.data : null;
}
