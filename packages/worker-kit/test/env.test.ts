import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { binding, envSchema, httpsOrigin, readEnv, requireEnv } from '../src/index.ts';

const schema = binding<{ get: () => void; put: () => void }>('get', 'put');
const noop = () => undefined;

const HTTP = 'http';

describe('httpsOrigin', () => {
  it.each([
    'https://marea-studio.plovatto.dev',
    'https://studio.test:8443',
    `${HTTP}://localhost:5173`,
  ])('accepts %s', (value) => {
    expect(httpsOrigin.safeParse(value).success).toBe(true);
  });

  it.each([
    '',
    'marea-studio.plovatto.dev',
    `${HTTP}://marea-studio.plovatto.dev`,
    'https://marea-studio.plovatto.dev/',
    'https://marea-studio.plovatto.dev/verificar',
    'https://marea-studio.plovatto.dev?x=1',
    'https://user@marea-studio.plovatto.dev',
    'ftp://localhost',
    'https://a.test; script-src *',
  ])('rejects %j', (value) => {
    expect(httpsOrigin.safeParse(value).success).toBe(false);
  });
});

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

describe('readEnv', () => {
  const env = envSchema({ KV: schema, TOKEN: z.string().min(8) });
  const KV = { get: noop, put: noop };

  it('returns a valid env', () => {
    expect(readEnv(env, { KV, TOKEN: 'long-enough' })).toEqual({ KV, TOKEN: 'long-enough' });
  });

  it('names every invalid and unknown variable without its value', () => {
    const read = () => readEnv(env, { TOKEN: 'secret', EXTRA: 'hidden' });
    expect(read).toThrow(
      new Error('invalid environment: KV (custom), TOKEN (too_small), EXTRA (unrecognized_keys)'),
    );
  });

  it('names the env itself when it is not an object', () => {
    expect(() => readEnv(env, null)).toThrow(new Error('invalid environment: env (invalid_type)'));
  });
});

describe('requireEnv', () => {
  const request = new Request('https://example.test/');
  const worker = { fetch: () => Promise.resolve(new Response('ok')) };

  it('serves the request when the env is valid', async () => {
    const response = await requireEnv(() => true, worker).fetch(request);
    expect(await response.text()).toBe('ok');
  });

  it('serves nothing when the env is invalid', async () => {
    const guarded = requireEnv(() => {
      throw new Error('invalid environment');
    }, worker);
    await expect(guarded.fetch(request)).rejects.toThrow('invalid environment');
  });
});
