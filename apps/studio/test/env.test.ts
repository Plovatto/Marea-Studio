import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { parseEnv } from '../workers/env.ts';

describe('studio env', () => {
  it('accepts the bindings declared in wrangler.jsonc', () => {
    expect(() => parseEnv(env)).not.toThrow();
  });

  it.each(['DB', 'BUCKET', 'SITE_HOSTS'])('fails without %s', (name) => {
    expect(() => parseEnv({ ...env, [name]: undefined })).toThrow(name);
  });

  it('rejects an unknown variable', () => {
    expect(() => parseEnv({ ...env, EXTRA: 'x' })).toThrow('EXTRA');
  });
});
