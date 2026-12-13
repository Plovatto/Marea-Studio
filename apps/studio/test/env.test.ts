import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { parseEnv } from '../workers/env.ts';

describe('studio env', () => {
  it('accepts the bindings and secrets of the worker', () => {
    expect(() => parseEnv(env)).not.toThrow();
  });

  it.each([
    'DB',
    'BUCKET',
    'SITE_HOSTS',
    'BETTER_AUTH_URL',
    'BETTER_AUTH_SECRET',
    'GOOGLE_CLIENT_ID',
    'GOOGLE_CLIENT_SECRET',
    'RESEND_API_KEY',
    'EMAIL_FROM',
    'TURNSTILE_SITE_KEY',
    'TURNSTILE_SECRET_KEY',
  ])('fails without %s', (name) => {
    expect(() => parseEnv({ ...env, [name]: undefined })).toThrow(name);
  });

  it('rejects a short session secret', () => {
    expect(() => parseEnv({ ...env, BETTER_AUTH_SECRET: 'short' })).toThrow('BETTER_AUTH_SECRET');
  });

  it('rejects an unknown variable', () => {
    expect(() => parseEnv({ ...env, EXTRA: 'x' })).toThrow('EXTRA');
  });
});
