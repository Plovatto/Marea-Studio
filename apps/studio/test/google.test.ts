import { describe, expect, it } from 'vitest';
import {
  cookiesOf,
  count,
  errorOf,
  get,
  ORIGIN,
  outside,
  post,
  SESSION_COOKIE,
  signInByCode,
  withApp,
} from './setup.ts';

withApp();

async function start() {
  const response = await post('/entrar', { intent: 'google' });
  const url = new URL(response.headers.get('location') ?? '');
  return { url, cookie: cookiesOf(response) };
}

async function callback(state?: string) {
  const { url, cookie } = await start();
  const value = state ?? url.searchParams.get('state') ?? '';
  return get(`/api/auth/callback/google?code=code&state=${value}`, cookie);
}

describe('sign in with Google', () => {
  it('sends the visitor to Google with our callback', async () => {
    const { url } = await start();

    expect(url.hostname).toBe('accounts.google.com');
    expect(url.searchParams.get('redirect_uri')).toBe(`${ORIGIN}/api/auth/callback/google`);
    expect(url.searchParams.get('state')).toBeTruthy();
  });

  it('opens a session for a verified e-mail', async () => {
    const response = await callback();

    expect(cookiesOf(response)).toContain(`${SESSION_COOKIE}=`);
    expect((await get('/', cookiesOf(response))).status).toBe(200);
  });

  it('rejects a callback with a bad state', async () => {
    const response = await callback('forged');

    expect(cookiesOf(response)).not.toContain(`${SESSION_COOKIE}=`);
    expect(await count('session')).toBe(0);
  });

  it('rejects an e-mail that Google did not verify', async () => {
    outside.google.email_verified = false;

    const response = await callback();

    expect(response.headers.get('location')).toContain('error');
    expect(await count('user')).toBe(0);
    expect(await count('session')).toBe(0);
  });

  it('uses the account created by e-mail code when the address is verified', async () => {
    await signInByCode();

    await callback();

    expect(await count('user')).toBe(1);
    expect(await count('account')).toBe(1);
  });

  it('does not link an unverified address to an existing account', async () => {
    await signInByCode();
    outside.google.email_verified = false;

    const response = await callback();

    expect(cookiesOf(response)).not.toContain(`${SESSION_COOKIE}=`);
    expect(await count('account')).toBe(0);
  });

  it('shows the failure on the sign-in page', async () => {
    expect(await errorOf(await get('/entrar?error=access_denied'))).toBe('google.failed');
  });
});
