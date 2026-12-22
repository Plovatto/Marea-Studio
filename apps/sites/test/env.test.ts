import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { parseEnv } from '../workers/env.ts';

const editorSecrets = [
  'GEMINI_API_KEY',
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

  it.each(['BUCKET', 'SITE_HOSTS', 'DB'])('fails without %s', (name) => {
    expect(() => parseEnv({ ...env, [name]: undefined })).toThrow(name);
  });

  it.each(editorSecrets)('rejects the editor secret %s', (name) => {
    expect(() => parseEnv({ ...env, [name]: 'value' })).toThrow(name);
  });

  it('rejects a database object without the D1 methods', () => {
    expect(() => parseEnv({ ...env, DB: {} })).toThrow('DB');
  });

  it('rejects a webhook token shorter than Asaas allows', () => {
    expect(() => parseEnv({ ...env, ASAAS_WEBHOOK_TOKEN: 'short' })).toThrow('ASAAS_WEBHOOK_TOKEN');
  });

  it('rejects a master key that is not base64', () => {
    expect(() => parseEnv({ ...env, MASTER_ENCRYPTION_KEY: 'not base64!' })).toThrow(
      'MASTER_ENCRYPTION_KEY',
    );
  });
});
