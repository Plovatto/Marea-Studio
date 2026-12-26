import { binding, envSchema, httpsOrigin, readEnv } from '@marea/worker-kit';

const schema = envSchema({
  BUCKET: binding<Pick<R2Bucket, 'get' | 'head'>>('get', 'head'),
  SITE_HOSTS: binding<Pick<KVNamespace, 'get'>>('get'),
  STUDIO_ORIGIN: httpsOrigin,
  IMAGES_PUBLIC_ORIGIN: httpsOrigin.optional(),
});

export function parseEnv(source: unknown) {
  return readEnv(schema, source);
}
