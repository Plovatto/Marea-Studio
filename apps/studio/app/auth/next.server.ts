const NEXT_COOKIE = '__Host-marea.next';
const NEXT_SECONDS = 15 * 60;
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const NEXT_PATH = new RegExp(
  `^(?:/admin/(?:convite/[A-Za-z0-9_-]{1,64}|${UUID}/(?:lista/baixar|lista|assinantes|mensagens|depoimentos|agenda|privacidade))|/editar/${UUID}/equipe)$`,
);
const PANEL_ACTION = new RegExp(`^(/admin/${UUID})/acao$`);
const MODULE_ACTION = new RegExp(`^(/admin/${UUID}/(?:lista|mensagens|depoimentos|agenda))/acao$`);

export const safeNext = (path: string | null | undefined) =>
  path && (INVITATION_PATH.test(path) || SITE_PATH.test(path)) ? path : null;

export const returnPathFor = (path: string) =>
  safeNext(path.replace(PANEL_ACTION, '$1/assinantes').replace(MODULE_ACTION, '$1'));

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
