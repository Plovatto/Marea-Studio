import { findUserLocale } from '@marea/db';
import { localeFromHeader, type Locale } from '@marea/i18n';
import { LANGUAGES } from '@marea/schema';
import { z } from 'zod';
import { appEnv } from '../auth/services.server.ts';

export const localeSchema = z.enum(LANGUAGES);

export const LOCALE_COOKIE = '__Host-marea.locale';

const COOKIE_SECONDS = 24 * 60 * 60;

export const localeCookieOptions = {
  path: '/',
  secure: true,
  httpOnly: true,
  sameSite: 'lax',
} as const;

export const keepChoice = (locale: Locale) =>
  `${LOCALE_COOKIE}=${locale}; Max-Age=${String(COOKIE_SECONDS)}; Path=/; HttpOnly; Secure; SameSite=Lax`;

export const dropChoice = `${LOCALE_COOKIE}=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax`;

export function chosenLocale(cookieHeader: string | null | undefined): Locale | null {
  const value = new RegExp(`(?:^|;\\s*)${LOCALE_COOKIE}=([^;]*)`).exec(cookieHeader ?? '')?.[1];
  return localeSchema.safeParse(value).data ?? null;
}

export const detectedLocale = (headers: Headers | undefined) =>
  localeFromHeader(headers?.get('accept-language') ?? null);

export async function resolveLocale(
  request: Request,
  account?: { id: string } | { email: string },
): Promise<Locale> {
  const saved = account ? await findUserLocale(appEnv().DB, account) : null;
  return saved ?? chosenLocale(request.headers.get('cookie')) ?? detectedLocale(request.headers);
}
