import { describe, expect, it } from 'vitest';
import { binding, envSchema } from '../src/index.ts';

const schema = binding<{ get: () => void; put: () => void }>('get', 'put');
const noop = () => undefined;

describe('binding', () => {
  it('accepts an object with every method', () => {
    expect(schema.safeParse({ get: noop, put: noop }).success).toBe(true);
  });

  it.each([undefined, null, 'SITE_HOSTS', {}, { get: noop }, { get: noop, put: 'x' }])(
    'rejects %j',
    (value) => {
      expect(schema.safeParse(value).success).toBe(false);
    },
  );
});

describe('envSchema', () => {
  const env = envSchema({ KV: schema });
  const KV = { get: noop, put: noop };

  it('ignores tooling internals prefixed with __', () => {
    expect(env.parse({ KV, __RUNNER: {} })).toEqual({ KV });
  });

  it('rejects any other unknown key', () => {
    expect(() => env.parse({ KV, _SECRET: 'x' })).toThrow('_SECRET');
  });

  it.each([undefined, null, 'env'])('rejects %j as an env', (source) => {
    expect(env.safeParse(source).success).toBe(false);
  });
});
