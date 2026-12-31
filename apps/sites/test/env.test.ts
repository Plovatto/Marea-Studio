import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { parseEnv } from '../workers/env.ts';

const editorSecrets = [
  'GEMINI_API_KEY',
  'MASTER_ENCRYPTION_KEY',
  'RESEND_API_KEY',
  'BETTER_AUTH_SECRET',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'CF_API_TOKEN',
  'CF_ZONE_ID',
];

describe('sites env', () => {
  it('accepts the bindings declared in wrangler.jsonc', () => {
    expect(() => parseEnv(env)).not.toThrow();
  });

  it.each(['BUCKET', 'SITE_HOSTS'])('fails without %s', (name) => {
    expect(() => parseEnv({ ...env, [name]: undefined })).toThrow(name);
  });

  it.each(editorSecrets)('rejects the editor secret %s', (name) => {
    expect(() => parseEnv({ ...env, [name]: 'value' })).toThrow(name);
  });

  it('reads the studio origin as a plain variable', () => {
    expect(parseEnv(env).STUDIO_ORIGIN).toBe('https://marea-studio.plovatto.dev');
  });

  it.each([undefined, 'marea-studio.plovatto.dev', 'https://marea-studio.plovatto.dev/x'])(
    'rejects the studio origin %j',
    (value) => {
      expect(() => parseEnv({ ...env, STUDIO_ORIGIN: value })).toThrow('STUDIO_ORIGIN');
    },
  );

  it('reads the image origin and works without it', () => {
    expect(parseEnv(env).IMAGES_PUBLIC_ORIGIN).toBe('https://img.plovatto.dev');
    expect(
      parseEnv({ ...env, IMAGES_PUBLIC_ORIGIN: undefined }).IMAGES_PUBLIC_ORIGIN,
    ).toBeUndefined();
  });

  it.each(['img.plovatto.dev', 'https://img.plovatto.dev/x', 'https://img.plovatto.dev?x=1'])(
    'rejects the image origin %j',
    (value) => {
      expect(() => parseEnv({ ...env, IMAGES_PUBLIC_ORIGIN: value })).toThrow(
        'IMAGES_PUBLIC_ORIGIN',
      );
    },
  );

  it('never receives the image bucket', () => {
    expect(() => parseEnv({ ...env, IMAGES: {} })).toThrow('IMAGES');
  });

  it('rejects the editor database', () => {
    expect(() => parseEnv({ ...env, DB: {} })).toThrow('DB');
  });
});
