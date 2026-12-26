import { env } from 'cloudflare:workers';
import { createDevSender, createResendSender } from '@marea/email';
import {
  CLOUDFLARE_API_HOST,
  createHttpClient,
  DNS_OVER_HTTPS_HOST,
  passesTurnstile as verifyTurnstile,
  TURNSTILE_HOST,
} from '@marea/http';
import { SIGN_IN_ACTION } from '@marea/schema/check-protocol';
import { parseEnv } from '../../workers/env.ts';

export const http = createHttpClient([
  'api.resend.com',
  TURNSTILE_HOST,
  CLOUDFLARE_API_HOST,
  DNS_OVER_HTTPS_HOST,
]);

export const appEnv = () => parseEnv(env);

export function emailSender() {
  const { RESEND_API_KEY: apiKey, EMAIL_FROM: from } = appEnv();
  return import.meta.env.MODE === 'development' && apiKey === 'fake'
    ? createDevSender((line) => {
        console.log(line);
      })
    : createResendSender({ apiKey, from, http });
}

export const passesTurnstile = (token: string, ip: string): Promise<boolean> => {
  const { TURNSTILE_SECRET_KEY: secret, BETTER_AUTH_URL: studio } = appEnv();
  return verifyTurnstile(http, {
    secret,
    token,
    ip,
    hostname: new URL(studio).hostname,
    action: SIGN_IN_ACTION,
  });
};
