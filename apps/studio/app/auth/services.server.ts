import { env } from 'cloudflare:workers';
import { createDevSender, createResendSender } from '@marea/email';
import { createHttpClient } from '@marea/http';
import { parseEnv } from '../../workers/env.ts';

const http = createHttpClient(['api.resend.com', 'challenges.cloudflare.com']);

export const appEnv = () => parseEnv(env);

export function emailSender() {
  const { RESEND_API_KEY: apiKey, EMAIL_FROM: from } = appEnv();
  return import.meta.env.MODE === 'development' && apiKey === 'fake'
    ? createDevSender((line) => {
        console.log(line);
      })
    : createResendSender({ apiKey, from, http });
}

export async function passesTurnstile(token: string, ip: string): Promise<boolean> {
  const response = await http('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({
      secret: appEnv().TURNSTILE_SECRET_KEY,
      response: token,
      remoteip: ip,
    }),
  });
  if (!response.ok) return false;
  const result = await response.json<{ success?: unknown }>();
  return result.success === true;
}
