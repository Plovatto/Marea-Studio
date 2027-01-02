import { DEFAULT_POOL_CREDITS } from '@marea/ai';
import { isTurnstileTestSecret } from '@marea/http';
import { binding, envSchema, httpsOrigin, readEnv } from '@marea/worker-kit';
import { z } from 'zod';

const text = z.string().min(1);

const schema = envSchema({
  DB: binding<D1Database>('prepare', 'batch'),
  BUCKET: binding<R2Bucket>('get', 'put', 'delete'),
  IMAGES: binding<R2Bucket>('head', 'put', 'delete', 'list').optional(),
  IMAGES_PUBLIC_ORIGIN: httpsOrigin.optional(),
  SITE_HOSTS: binding<KVNamespace>('get', 'put'),
  BETTER_AUTH_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32),
  GOOGLE_CLIENT_ID: text,
  GOOGLE_CLIENT_SECRET: text,
  RESEND_API_KEY: text,
  EMAIL_FROM: text,
  TURNSTILE_SITE_KEY: text,
  TURNSTILE_SECRET_KEY: text,
  MAX_SITES_PER_OWNER: z.coerce.number().int().min(1).max(100).default(3),
  KV_DAILY_WRITE_LIMIT: z.coerce.number().int().min(1).max(999).default(800),
  AI_DAILY_POOL_CREDITS: z.coerce
    .number()
    .int()
    .min(0)
    .max(10_000_000)
    .default(DEFAULT_POOL_CREDITS),
  MASTER_ENCRYPTION_KEY: z.string().optional(),
  OPERATOR_EMAIL: z.string().trim().toLowerCase().optional(),
  GEMINI_API_KEY: z.string().optional(),
  CF_API_TOKEN: z
    .string()
    .regex(/^[A-Za-z0-9_-]{20,200}$/)
    .optional()
    .catch(undefined),
  CF_ZONE_ID: z
    .string()
    .regex(/^[0-9a-f]{32}$/)
    .optional()
    .catch(undefined),
  ASAAS_WEBHOOK_TOKEN: z
    .string()
    .regex(/^\S{32,255}$/)
    .optional()
    .catch(undefined),
}).superRefine((value, context) => {
  if (
    URL.parse(value.BETTER_AUTH_URL)?.protocol === 'https:' &&
    isTurnstileTestSecret(value.TURNSTILE_SECRET_KEY.trim())
  ) {
    context.addIssue({
      code: 'custom',
      path: ['TURNSTILE_SECRET_KEY'],
      message: 'test secret on an https deployment',
    });
  }
});

export function parseEnv(source: unknown) {
  const parsed = readEnv(schema, source);
  if ((parsed.IMAGES === undefined) !== (parsed.IMAGES_PUBLIC_ORIGIN === undefined)) {
    throw new Error('invalid environment: IMAGES and IMAGES_PUBLIC_ORIGIN must be set together');
  }
  return parsed;
}
