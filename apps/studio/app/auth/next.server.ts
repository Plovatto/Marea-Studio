const NEXT_COOKIE = '__Host-marea.next';
const NEXT_SECONDS = 15 * 60;
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const INVITATION_PATH = /^\/admin\/convite\/[A-Za-z0-9_-]{1,64}$/;
const SITE_PATH = new RegExp(`^/admin/${UUID}/(?:lista/baixar|privacidade)$`);

export const safeNext = (path: string | null | undefined) =>
  path && (INVITATION_PATH.test(path) || SITE_PATH.test(path)) ? path : null;

export const rememberNext = (path: string) =>
  `${NEXT_COOKIE}=${path}; Max-Age=${String(NEXT_SECONDS)}; Path=/; HttpOnly; Secure; SameSite=Lax`;

export const forgetNext = `${NEXT_COOKIE}=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax`;

export function readNext(cookieHeader: string | null | undefined) {
  const entry = cookieHeader
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${NEXT_COOKIE}=`));
  return safeNext(entry?.slice(NEXT_COOKIE.length + 1));
}
