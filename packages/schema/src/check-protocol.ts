import type { LANGUAGES } from './enums.ts';

export const CHECK_ACTION = 'visitor-check';

export const SIGN_IN_ACTION = 'sign-in';

export const CHECK_ERRORS = ['script', 'failed', 'timeout'] as const;

export const CHECK_MESSAGE = {
  token: 'marea.check',
  reset: 'marea.check.reset',
  error: 'marea.check.error',
  refresh: 'marea.check.refresh',
} as const;

export type CheckError = (typeof CHECK_ERRORS)[number];

export const CHECK_META = 'marea-check';

export const CHECK_THEMES = ['auto', 'light', 'dark'] as const;

export type CheckTheme = (typeof CHECK_THEMES)[number];

const MAX_TOKEN_LENGTH = 2048;

const CHECK_SITE_ID = /^[A-Za-z0-9_-]{1,64}$/;

export const isCheckSiteId = (value: unknown): value is string =>
  typeof value === 'string' && CHECK_SITE_ID.test(value);

export type CheckMessage =
  | { type: typeof CHECK_MESSAGE.token; token: string; siteId: string }
  | { type: typeof CHECK_MESSAGE.reset }
  | { type: typeof CHECK_MESSAGE.error; code: CheckError };

const hasExactly = (value: object, keys: readonly string[]) => {
  const own = Object.keys(value);
  return own.length === keys.length && keys.every((key) => own.includes(key));
};

const isCheckError = (value: unknown): value is CheckError =>
  CHECK_ERRORS.some((code) => code === value);

export function readCheckMessage(value: unknown): CheckMessage | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const type: unknown = Reflect.get(value, 'type');
  const token: unknown = Reflect.get(value, 'token');
  const siteId: unknown = Reflect.get(value, 'siteId');
  const code: unknown = Reflect.get(value, 'code');
  if (type === CHECK_MESSAGE.reset) {
    return hasExactly(value, ['type']) ? { type } : undefined;
  }
  if (type === CHECK_MESSAGE.error) {
    return hasExactly(value, ['type', 'code']) && isCheckError(code) ? { type, code } : undefined;
  }
  const tokenFits =
    typeof token === 'string' && token.length >= 1 && token.length <= MAX_TOKEN_LENGTH;
  if (type === CHECK_MESSAGE.token && hasExactly(value, ['type', 'token', 'siteId'])) {
    return tokenFits && isCheckSiteId(siteId) ? { type, token, siteId } : undefined;
  }
  return undefined;
}

export function checkFrameUrl(
  frame: string,
  query: { origin: string; lang: (typeof LANGUAGES)[number]; theme: CheckTheme },
): string {
  const url = new URL(frame);
  url.search = new URLSearchParams(query).toString();
  return url.toString();
}
