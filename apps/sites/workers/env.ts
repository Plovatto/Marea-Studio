import { masterKeySchema } from '@marea/crypto';
import { binding, envSchema, readEnv } from '@marea/worker-kit';
import { z } from 'zod';

const schema = envSchema({
  BUCKET: binding<Pick<R2Bucket, 'get' | 'head'>>('get', 'head'),
  SITE_HOSTS: binding<Pick<KVNamespace, 'get'>>('get'),
  DB: binding<D1Database>('prepare', 'batch'),
  MASTER_ENCRYPTION_KEY: masterKeySchema.optional(),
  ASAAS_WEBHOOK_TOKEN: z
    .string()
    .regex(/^\S{32,255}$/)
    .optional(),
  TURNSTILE_SECRET_KEY: z.string().min(1).optional(),
});

export type SitesEnv = z.infer<typeof schema>;

export function parseEnv(source: unknown) {
  return readEnv(schema, source);
}
