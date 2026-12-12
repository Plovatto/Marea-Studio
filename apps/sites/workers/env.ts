import { binding, envSchema } from '@marea/worker-kit';

const schema = envSchema({
  BUCKET: binding<Pick<R2Bucket, 'get' | 'head'>>('get', 'head'),
  SITE_HOSTS: binding<Pick<KVNamespace, 'get'>>('get'),
});

export function parseEnv(source: unknown) {
  return schema.parse(source);
}
