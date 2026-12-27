import { dropBinding, isBound, replaceBinding } from '@marea/db';
import { sha256Hex } from '@marea/worker-kit';
import { appEnv } from './services.server.ts';

const CODE_COOKIE = '__Host-marea.code';

const BINDING_SECONDS = 10 * 60;
const ATTRIBUTES = 'Path=/; HttpOnly; Secure; SameSite=Lax';

const tokenIn = (request: Request) => {
  const cookies = request.headers.get('cookie') ?? '';
  return new RegExp(`(?:^|;\\s*)${CODE_COOKIE}=([0-9a-f]{64})(?:;|$)`, 'u').exec(cookies)?.[1];
};

export async function bindCodeToBrowser(scope: string): Promise<string> {
  const token = `${crypto.randomUUID()}${crypto.randomUUID()}`.replaceAll('-', '');
  await replaceBinding(appEnv().DB, {
    scope,
    token: await sha256Hex(token),
    windowMs: BINDING_SECONDS * 1000,
    now: Date.now(),
  });
  return `${CODE_COOKIE}=${token}; Max-Age=${String(BINDING_SECONDS)}; ${ATTRIBUTES}`;
}

export async function browserHoldsCode(request: Request, scope: string): Promise<boolean> {
  const token = tokenIn(request);
  if (token === undefined) return false;
  return isBound(appEnv().DB, { scope, token: await sha256Hex(token), now: Date.now() });
}

export async function spendBinding(request: Request, scope: string): Promise<[string, string]> {
  const token = tokenIn(request);
  if (token !== undefined) {
    await dropBinding(appEnv().DB, { scope, token: await sha256Hex(token) });
  }
  return ['set-cookie', `${CODE_COOKIE}=; Max-Age=0; ${ATTRIBUTES}`];
}
