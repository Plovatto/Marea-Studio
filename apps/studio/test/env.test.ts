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

  it('refuses a Cloudflare test captcha secret on an https deployment', () => {
    const testSecret = '1x0000000000000000000000000000000AA';
    expect(() =>
      parseEnv({
        ...env,
        BETTER_AUTH_URL: 'https://studio.example',
        TURNSTILE_SECRET_KEY: testSecret,
      }),
    ).toThrow('TURNSTILE_SECRET_KEY');
  });

  it.each([
    ['an upper-case scheme', 'HTTPS://studio.example', '1x0000000000000000000000000000000AA'],
    ['a trailing newline', 'https://studio.example', '1x0000000000000000000000000000000AA\n'],
  ])('refuses a test captcha secret with %s', (_name, url, secret) => {
    expect(() => parseEnv({ ...env, BETTER_AUTH_URL: url, TURNSTILE_SECRET_KEY: secret })).toThrow(
      'TURNSTILE_SECRET_KEY',
    );
  });

  it('reports a malformed studio address as an invalid variable, not a crash', () => {
    const attempt = () => parseEnv({ ...env, BETTER_AUTH_URL: 'not a url' });

    expect(attempt).toThrow('BETTER_AUTH_URL');
    expect(attempt).not.toThrow(TypeError);
  });

  it('allows a Cloudflare test captcha secret on a local http address', () => {
    expect(() =>
      parseEnv({
        ...env,
        BETTER_AUTH_URL: 'http://localhost:5173',
        TURNSTILE_SECRET_KEY: '1x0000000000000000000000000000000AA',
      }),
    ).not.toThrow();
  });

  it('allows a real captcha secret on an https deployment', () => {
    expect(() =>
      parseEnv({
        ...env,
        BETTER_AUTH_URL: 'https://studio.example',
        TURNSTILE_SECRET_KEY: '0x4AAAA-real',
      }),
    ).not.toThrow();
  });

  it('rejects an unknown variable', () => {
    expect(() => parseEnv({ ...env, EXTRA: 'x' })).toThrow('EXTRA');
  });
});
