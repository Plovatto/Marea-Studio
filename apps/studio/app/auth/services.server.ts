import { env } from 'cloudflare:workers';
import { createDevSender, createResendSender } from '@marea/email';
import { createHttpClient, passesTurnstile as verifyTurnstile, TURNSTILE_HOST } from '@marea/http';
import { parseEnv } from '../../workers/env.ts';

const http = createHttpClient(['api.resend.com', TURNSTILE_HOST]);

export const appEnv = () => parseEnv(env);

export function emailSender() {
  const { RESEND_API_KEY: apiKey, EMAIL_FROM: from } = appEnv();
  return import.meta.env.MODE === 'development' && apiKey === 'fake'
    ? createDevSender((line) => {
        console.log(line);
      })
    : createResendSender({ apiKey, from, http });
}

export const passesTurnstile = (token: string, ip: string): Promise<boolean> =>
  verifyTurnstile(http, { secret: appEnv().TURNSTILE_SECRET_KEY, token, ip });
