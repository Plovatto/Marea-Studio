import { consumeDailyLimit, consumeLimit, recordEmail } from '@marea/db';
import { loginCodeEmail } from '@marea/email';
import type { ErrorCode } from '@marea/i18n';
import { LIMITS } from '@marea/schema';
import { codeFor, failure, type Failure } from '@marea/worker-kit';
import { data, redirect } from 'react-router';
import { z } from 'zod';
import { cookiesOf, getAuth, issueSignInCode, SIGN_IN_PATH } from './auth.server.ts';
import { ipOf, sourceKeyOf } from '../apps/visitor-source.server.ts';
import { resolveLocale } from '../i18n/locale.server.ts';
import { readFormUpTo, refuseLargeForm } from '../lib/read-form.ts';
import { appEnv, emailSender, passesTurnstile } from './services.server.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());

const form = z.discriminatedUnion('intent', [
  z.strictObject({
    intent: z.literal('send'),
    email,
    'cf-turnstile-response': z.string().max(2048).default(''),
  }),
  z.strictObject({
    intent: z.literal('verify'),
    email,
    code: z.string().trim().max(32),
  }),
  z.strictObject({ intent: z.literal('google') }),
]);

export interface SignInState extends Partial<Failure> {
  email?: string;
}

async function digest(value: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

function consume(key: string, max: number, windowMs: number) {
  return consumeLimit(appEnv().DB, { key, max, windowMs, now: Date.now() });
}

async function sendCode(request: Request, address: string, token: string) {
  if (!(await passesTurnstile(token, ipOf(request))))
    return failure(400, { error: 'captcha.failed' });

  const who = await digest(address);
  const allowed =
    (await consume(`code:ip:${await sourceKeyOf(request)}`, 20, HOUR)) &&
    (await consume(`code:cooldown:${who}`, 1, MINUTE)) &&
    (await consume(`code:hour:${who}`, 5, HOUR));
  if (!allowed) return failure(429, { error: 'request.rate_limited' });
  if (!(await consumeDailyLimit(appEnv().DB, { key: 'code:day', max: 90, now: Date.now() })))
    return failure(429, { error: 'code.daily_limit' });

  const code = await issueSignInCode(address);
  const locale = await resolveLocale(request, { email: address });
  try {
    await emailSender()({ to: address, ...loginCodeEmail(locale, code) });
  } catch {
    console.error('sign-in e-mail was not sent');
    return failure(502, { error: 'code.send_failed' });
  }
  await recordEmail(appEnv().DB, 'login_code', Date.now());
  return data<SignInState>({ email: address });
}

const CODE_ERRORS: Readonly<Record<string, ErrorCode>> = {
  INVALID_OTP: 'code.invalid',
  OTP_EXPIRED: 'code.expired',
  TOO_MANY_ATTEMPTS: 'code.too_many_attempts',
};

async function verifyCode(request: Request, address: string, code: string) {
  const response = await getAuth().api.signInEmailOTP({
    body: { email: address, otp: code },
    headers: request.headers,
    asResponse: true,
  });
  if (response.ok) return redirect('/', { headers: cookiesOf(response) });

  const body = await response.json<{ code?: string }>();
  return failure(400, {
    email: address,
    error: CODE_ERRORS[body.code ?? ''] ?? 'error.unexpected',
  });
}

async function startGoogle(request: Request) {
  const allowed = await consume(`google:ip:${await sourceKeyOf(request)}`, 20, HOUR);
  if (!allowed) return failure(429, { error: 'request.rate_limited' });

  const response = await getAuth().api.signInSocial({
    body: { provider: 'google', callbackURL: '/', errorCallbackURL: SIGN_IN_PATH },
    headers: request.headers,
    asResponse: true,
  });
  const { url } = await response.json<{ url: string }>();
  return redirect(url, { headers: cookiesOf(response) });
}

export async function signIn(request: Request) {
  const fields = await readFormUpTo(request, LIMITS.signInFormBytes);
  if (!fields) return refuseLargeForm();
  const parsed = form.safeParse(fields);
  if (!parsed.success) {
    return failure(400, { error: codeFor(parsed.error.issues, { email: 'email.invalid' }) });
  }

  const input = parsed.data;
  try {
    if (input.intent === 'google') return await startGoogle(request);
    if (input.intent === 'verify') return await verifyCode(request, input.email, input.code);
    return await sendCode(request, input.email, input['cf-turnstile-response']);
  } catch {
    console.error('sign-in failed');
    const email = input.intent === 'verify' ? { email: input.email } : {};
    return failure(500, { error: 'error.unexpected', ...email });
  }
}
