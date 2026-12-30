import {
  checkSignInCode,
  forgetSignInCode,
  storeSignInCode,
  type SignInCodeCheck,
} from '@marea/db';
import { sha256Hex } from '@marea/worker-kit';
import { CODE_WINDOW_SECONDS, signInCodeHash } from './auth.server.ts';
import { appEnv } from './services.server.ts';

const CODE_COOKIE = '__Host-marea.code';

const ATTRIBUTES = 'Path=/; HttpOnly; Secure; SameSite=Lax';

const tokenIn = (request: Request) => {
  const cookies = request.headers.get('cookie') ?? '';
  return new RegExp(`(?:^|;\\s*)${CODE_COOKIE}=([0-9a-f]{64})(?:;|$)`, 'u').exec(cookies)?.[1];
};

export interface BrowserCode {
  binding: string;
  cookie: string;
}

export async function bindCodeToBrowser(scope: string, code: string): Promise<BrowserCode> {
  const token = `${crypto.randomUUID()}${crypto.randomUUID()}`.replaceAll('-', '');
  const binding = await sha256Hex(token);
  await storeSignInCode(appEnv().DB, {
    scope,
    binding,
    codeHash: await signInCodeHash(code),
    windowMs: CODE_WINDOW_SECONDS * 1000,
    now: Date.now(),
  });
  return {
    binding,
    cookie: `${CODE_COOKIE}=${token}; Max-Age=${String(CODE_WINDOW_SECONDS)}; ${ATTRIBUTES}`,
  };
}

export function forgetBrowserCode(scope: string, binding: string) {
  return forgetSignInCode(appEnv().DB, { scope, binding });
}

export async function forgetEarlierBrowserCode(request: Request, scope: string) {
  const token = tokenIn(request);
  if (token !== undefined) await forgetBrowserCode(scope, await sha256Hex(token));
}

export async function checkBrowserCode(
  request: Request,
  scope: string,
  code: string,
): Promise<SignInCodeCheck> {
  const token = tokenIn(request);
  if (token === undefined) return 'missing';
  return checkSignInCode(appEnv().DB, {
    scope,
    binding: await sha256Hex(token),
    codeHash: await signInCodeHash(code),
    now: Date.now(),
  });
}

export const spentCodeCookie = (): [string, string] => [
  'set-cookie',
  `${CODE_COOKIE}=; Max-Age=0; ${ATTRIBUTES}`,
];
