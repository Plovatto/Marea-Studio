import { AsyncLocalStorage } from 'node:async_hooks';
import { authDatabase, saveChosenLocale, saveDetectedLocale } from '@marea/db';
import { betterAuth, type GenericEndpointContext } from 'better-auth';
import { emailOTP, organization } from 'better-auth/plugins';
import {
  chosenLocale,
  detectedLocale,
  LOCALE_COOKIE,
  localeCookieOptions,
} from '../i18n/locale.server.ts';
import { appEnv } from './services.server.ts';
import { INVITATION_SECONDS, teamAccess, teamRoles } from './team-access.server.ts';

export const SIGN_IN_PATH = '/entrar';
export const RECENT_SECONDS = 15 * 60;

const DAY_SECONDS = 24 * 60 * 60;
const CODE_SECONDS = 5 * 60;

export const cookiesOf = (response: Response) =>
  response.headers.getSetCookie().map((value): [string, string] => ['set-cookie', value]);

const issued = new AsyncLocalStorage<{ code?: string }>();
const invited = new AsyncLocalStorage<{ id?: string }>();

async function keyedHash(secret: string, value: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(value));
  return btoa(String.fromCharCode(...new Uint8Array(signature)));
}

async function saveSignInLocale(userId: string, context: GenericEndpointContext | null) {
  const { DB } = appEnv();
  const chosen = chosenLocale(context?.headers?.get('cookie'));
  if (!chosen) return saveDetectedLocale(DB, userId, detectedLocale(context?.headers));
  await saveChosenLocale(DB, userId, chosen);
  context?.setCookie(LOCALE_COOKIE, '', { ...localeCookieOptions, maxAge: 0 });
}

function createAuth() {
  const env = appEnv();
  const cookie = (name: string) => ({ name: `__Host-marea.${name}` });

  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: authDatabase(env.DB),
    logger: { disabled: true },
    telemetry: { enabled: false },
    rateLimit: { enabled: false },
    session: { expiresIn: 30 * DAY_SECONDS, updateAge: DAY_SECONDS, freshAge: RECENT_SECONDS },
    account: { encryptOAuthTokens: true },
    socialProviders: {
      google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET },
    },
    onAPIError: { errorURL: new URL(SIGN_IN_PATH, env.BETTER_AUTH_URL).href },
    databaseHooks: {
      session: {
        create: {
          before: (session, context) => saveSignInLocale(session.userId, context),
        },
      },
      user: {
        create: {
          before: (user) => Promise.resolve(user.emailVerified ? undefined : false),
        },
      },
    },
    advanced: {
      useSecureCookies: false,
      defaultCookieAttributes: { secure: true, httpOnly: true, sameSite: 'lax', path: '/' },
      ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] },
      cookies: {
        session_token: cookie('session'),
        session_data: cookie('data'),
        dont_remember: cookie('forget'),
        state: cookie('state'),
        oauth_state: cookie('oauth_state'),
      },
    },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: CODE_SECONDS,
        allowedAttempts: 3,
        storeOTP: { hash: (otp) => keyedHash(env.BETTER_AUTH_SECRET, otp) },
        sendVerificationOTP: ({ otp }) => {
          const store = issued.getStore();
          if (store) store.code = otp;
          return Promise.resolve();
        },
      }),
      organization({
        ac: teamAccess,
        roles: teamRoles,
        allowUserToCreateOrganization: false,
        invitationExpiresIn: INVITATION_SECONDS,
        cancelPendingInvitationsOnReInvite: true,
        requireEmailVerificationOnInvitation: true,
        sendInvitationEmail: ({ id }) => {
          const store = invited.getStore();
          if (store) store.id = id;
          return Promise.resolve();
        },
      }),
    ],
  });
}

let instance: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  instance ??= createAuth();
  return instance;
}

export async function issueSignInCode(email: string): Promise<string> {
  const store: { code?: string } = {};
  await issued.run(store, () =>
    getAuth().api.sendVerificationOTP({ body: { email, type: 'sign-in' } }),
  );
  if (!store.code) throw new Error('sign-in code was not issued');
  return store.code;
}

export async function createTeamInvitation(
  headers: Headers,
  body: { email: string; role: 'equipe' | 'financeiro'; organizationId: string },
): Promise<string> {
  const store: { id?: string } = {};
  await invited.run(store, () => getAuth().api.createInvitation({ body, headers }));
  if (!store.id) throw new Error('invitation was not issued');
  return store.id;
}
