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

  it('turns the public image bucket on only with both its binding and its origin', () => {
    expect(parseEnv(env).IMAGES_PUBLIC_ORIGIN).toBe('https://img.plovatto.dev');
    const off = { ...env, IMAGES: undefined, IMAGES_PUBLIC_ORIGIN: undefined };
    expect(parseEnv(off).IMAGES).toBeUndefined();
    expect(() => parseEnv({ ...env, IMAGES: undefined })).toThrow('IMAGES');
    expect(() => parseEnv({ ...env, IMAGES_PUBLIC_ORIGIN: undefined })).toThrow('IMAGES');
    expect(() => parseEnv({ ...env, IMAGES_PUBLIC_ORIGIN: 'https://img.plovatto.dev/x' })).toThrow(
      'IMAGES_PUBLIC_ORIGIN',
    );
  });

  it('rejects a short session secret', () => {
    expect(() => parseEnv({ ...env, BETTER_AUTH_SECRET: 'short' })).toThrow('BETTER_AUTH_SECRET');
  });

  it('treats a malformed Asaas webhook token as unset so the studio stays up', () => {
    expect(parseEnv({ ...env, ASAAS_WEBHOOK_TOKEN: 'short' }).ASAAS_WEBHOOK_TOKEN).toBeUndefined();
    const token = 'w'.repeat(40);
    expect(parseEnv({ ...env, ASAAS_WEBHOOK_TOKEN: token }).ASAAS_WEBHOOK_TOKEN).toBe(token);
  });

  it('rejects an unknown variable', () => {
    expect(() => parseEnv({ ...env, EXTRA: 'x' })).toThrow('EXTRA');
  });
});
