import {
  consumeDailyLimit,
  consumeLimit,
  EMAIL_DAILY_LIMIT,
  releaseEmail,
  reserveEmail,
  userExists,
  type SignInCodeCheck,
} from '@marea/db';
import { loginCodeEmail } from '@marea/email';
import type { ErrorCode } from '@marea/i18n';
import { LIMITS } from '@marea/schema';
import { codeFor, failure, logFailure, type Failure } from '@marea/worker-kit';
import { data, redirect, redirectDocument } from 'react-router';
import { z } from 'zod';
import { cookiesOf, getAuth, newSignInCode, openSignInCode, SIGN_IN_PATH } from './auth.server.ts';
import {
  bindCodeToBrowser,
  checkBrowserCode,
  forgetBrowserCode,
  forgetEarlierBrowserCode,
  spentCodeCookie,
  type BrowserCode,
} from './code-binding.server.ts';
import { ipOf, networkOf, sourceKeyOf, sourceOf } from '../apps/visitor-source.server.ts';
import { resolveLocale } from '../i18n/locale.server.ts';
import { readFormUpTo, refuseLargeForm } from '../lib/read-form.ts';
import { appEnv, emailSender, passesTurnstile } from './services.server.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const CODE_PATTERN = /^\d{8}$/u;
const SEND_PER_NETWORK_HOUR = 20;
const SEND_PER_NETWORK_DAY = 30;
const SEND_PER_ADDRESS_NETWORK_HOUR = 3;
const SEND_PER_ADDRESS_NETWORK_DAY = 4;
const SEND_PER_ADDRESS_WIDE_NETWORK_DAY = 8;
const SEND_PER_ADDRESS_DAY = 12;
const VERIFY_PER_NETWORK_HOUR = 30;
const DAY_CODES_ACCOUNTS = 90;
const DAY_CODES_NEW_ADDRESSES = 60;
const EMAIL_RESERVED_FOR_ACCOUNTS = 15;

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

function consumeToday(key: string, max: number) {
  return consumeDailyLimit(appEnv().DB, { key, max, now: Date.now() });
}

async function forgetEarlierCode(request: Request, who: string) {
  try {
    await forgetEarlierBrowserCode(request, who);
  } catch (error) {
    logFailure('earlier sign-in code was not forgotten', error);
  }
}

async function sendCode(request: Request, address: string, token: string) {
  if (!(await passesTurnstile(token, ipOf(request))))
    return failure(400, { error: 'captcha.failed' });

  const who = await digest(address);
  const source = await sourceKeyOf(request);
  const ip = ipOf(request);
  const widerNetwork = networkOf(ip) === sourceOf(ip) ? undefined : await digest(networkOf(ip));
  const allowed =
    (await consume(`code:ip:${source}`, SEND_PER_NETWORK_HOUR, HOUR)) &&
    (await consumeToday(`code:ip-day:${source}`, SEND_PER_NETWORK_DAY)) &&
    (await consume(`code:cooldown:${who}:${source}`, 1, MINUTE)) &&
    (await consume(`code:hour:${who}:${source}`, SEND_PER_ADDRESS_NETWORK_HOUR, HOUR)) &&
    (await consumeToday(`code:address-network:${who}:${source}`, SEND_PER_ADDRESS_NETWORK_DAY)) &&
    (widerNetwork === undefined ||
      (await consumeToday(
        `code:address-wide:${who}:${widerNetwork}`,
        SEND_PER_ADDRESS_WIDE_NETWORK_DAY,
      ))) &&
    (await consumeToday(`code:address:${who}`, SEND_PER_ADDRESS_DAY));
  if (!allowed) return failure(429, { error: 'request.rate_limited' });
  const hasAccount = await userExists(appEnv().DB, address);
  const dayMax = hasAccount ? DAY_CODES_ACCOUNTS : DAY_CODES_NEW_ADDRESSES;
  if (!(await consumeToday('code:day', dayMax))) return failure(429, { error: 'code.daily_limit' });

  const slot = await reserveEmail(appEnv().DB, {
    kind: 'login_code',
    max: hasAccount ? EMAIL_DAILY_LIMIT : EMAIL_DAILY_LIMIT - EMAIL_RESERVED_FOR_ACCOUNTS,
    now: Date.now(),
  });
  if (!slot) return failure(429, { error: 'code.daily_limit' });

  let browser: BrowserCode | undefined;
  try {
    const code = newSignInCode();
    browser = await bindCodeToBrowser(who, code);
    const locale = await resolveLocale(request, { email: address });
    await emailSender()({ to: address, ...loginCodeEmail(locale, code) });
    await forgetEarlierCode(request, who);
    return data<SignInState>({ email: address }, { headers: { 'set-cookie': browser.cookie } });
  } catch (error) {
    logFailure('sign-in e-mail was not sent', error);
    try {
      if (browser) await forgetBrowserCode(who, browser.binding);
    } catch (forgetError) {
      logFailure('sign-in code was not forgotten', forgetError);
    }
    await releaseEmail(appEnv().DB, slot);
    return failure(502, { error: 'code.send_failed' });
  }
}

const CODE_ERRORS: Readonly<Record<string, ErrorCode>> = {
  INVALID_OTP: 'code.invalid',
  OTP_EXPIRED: 'code.expired',
  TOO_MANY_ATTEMPTS: 'code.too_many_attempts',
};

const CHECK_ERRORS: Readonly<Record<Exclude<SignInCodeCheck, 'ok' | 'missing'>, ErrorCode>> = {
  wrong: 'code.invalid',
  expired: 'code.expired',
  too_many: 'code.too_many_attempts',
};

async function verifyCode(request: Request, address: string, code: string) {
  const scope = await digest(address);
  const check = CODE_PATTERN.test(code) ? await checkBrowserCode(request, scope, code) : 'missing';
  if (check === 'missing') {
    const source = await sourceKeyOf(request);
    if (!(await consume(`verify:ip:${source}`, VERIFY_PER_NETWORK_HOUR, HOUR)))
      return failure(429, { email: address, error: 'request.rate_limited' });
    return failure(400, { email: address, error: 'code.invalid' });
  }

  if (check !== 'ok') return failure(400, { email: address, error: CHECK_ERRORS[check] });

  await openSignInCode(address, code);
  const response = await getAuth().api.signInEmailOTP({
    body: { email: address, otp: code },
    headers: request.headers,
    asResponse: true,
  });
  if (response.ok) {
    return redirectDocument('/', { headers: [...cookiesOf(response), spentCodeCookie()] });
  }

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
  } catch (error) {
    logFailure('sign-in failed', error);
    const email = input.intent === 'verify' ? { email: input.email } : {};
    return failure(500, { error: 'error.unexpected', ...email });
  }
}
