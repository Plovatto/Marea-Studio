import { binding, envSchema } from '@marea/worker-kit';

const schema = envSchema({
  DB: binding<D1Database>('prepare', 'batch'),
  BUCKET: binding<R2Bucket>('get', 'put'),
  SITE_HOSTS: binding<KVNamespace>('get', 'put'),
});

export function parseEnv(source: unknown) {
  return schema.parse(source);
}
