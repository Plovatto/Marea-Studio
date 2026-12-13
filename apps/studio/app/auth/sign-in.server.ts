import { consumeLimit } from '@marea/db';
import { loginCodeEmail } from '@marea/email';
import { data, redirect } from 'react-router';
import { z } from 'zod';
import { cookiesOf, getAuth, issueSignInCode, SIGN_IN_PATH } from './auth.server.ts';
import { resolveLocale } from '../i18n/locale.server.ts';
import { appEnv, emailSender, passesTurnstile } from './services.server.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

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

type SignInError =
  | 'invalid_email'
  | 'captcha'
  | 'rate_limited'
  | 'daily_limit'
  | 'send_failed'
  | 'invalid_code'
  | 'expired_code'
  | 'too_many_attempts';

export interface SignInState {
  email?: string;
  error?: SignInError;
}

const fail = (status: number, state: SignInState) => data(state, { status });

async function digest(value: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

function consume(key: string, max: number, windowMs: number) {
  return consumeLimit(appEnv().DB, { key, max, windowMs, now: Date.now() });
}

const clientIp = (request: Request) => request.headers.get('cf-connecting-ip') ?? 'unknown';

async function sendCode(request: Request, address: string, token: string) {
  const ip = clientIp(request);
  if (!(await passesTurnstile(token, ip))) return fail(400, { error: 'captcha' });

  const who = await digest(address);
  const allowed =
    (await consume(`code:ip:${await digest(ip)}`, 20, HOUR)) &&
    (await consume(`code:cooldown:${who}`, 1, MINUTE)) &&
    (await consume(`code:hour:${who}`, 5, HOUR));
  if (!allowed) return fail(429, { error: 'rate_limited' });
  if (!(await consume('code:day', 90, DAY))) return fail(429, { error: 'daily_limit' });

  const code = await issueSignInCode(address);
  const locale = await resolveLocale(request, { email: address });
  try {
    await emailSender()({ to: address, ...loginCodeEmail(locale, code) });
  } catch {
    console.error('sign-in e-mail was not sent');
    return fail(502, { error: 'send_failed' });
  }
  return data<SignInState>({ email: address });
}

const CODE_ERRORS: Readonly<Record<string, SignInError>> = {
  OTP_EXPIRED: 'expired_code',
  TOO_MANY_ATTEMPTS: 'too_many_attempts',
};

async function verifyCode(request: Request, address: string, code: string) {
  const response = await getAuth().api.signInEmailOTP({
    body: { email: address, otp: code },
    headers: request.headers,
    asResponse: true,
  });
  if (response.ok) return redirect('/', { headers: cookiesOf(response) });

  const body = await response.json<{ code?: string }>();
  return fail(400, {
    email: address,
    error: CODE_ERRORS[body.code ?? ''] ?? 'invalid_code',
  });
}

async function startGoogle(request: Request) {
  const allowed = await consume(`google:ip:${await digest(clientIp(request))}`, 20, HOUR);
  if (!allowed) return fail(429, { error: 'rate_limited' });

  const response = await getAuth().api.signInSocial({
    body: { provider: 'google', callbackURL: '/', errorCallbackURL: SIGN_IN_PATH },
    headers: request.headers,
    asResponse: true,
  });
  const { url } = await response.json<{ url: string }>();
  return redirect(url, { headers: cookiesOf(response) });
}

export async function signIn(request: Request) {
  const parsed = form.safeParse(Object.fromEntries(await request.formData()));
  if (!parsed.success) return fail(400, { error: 'invalid_email' });

  const input = parsed.data;
  if (input.intent === 'google') return startGoogle(request);
  if (input.intent === 'verify') return verifyCode(request, input.email, input.code);
  return sendCode(request, input.email, input['cf-turnstile-response']);
}
