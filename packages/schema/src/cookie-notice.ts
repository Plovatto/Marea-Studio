import { z } from 'zod';
import { line } from './fields.ts';
import { LIMITS } from './limits.ts';
import { parseUrl } from './parse-url.ts';

export const COOKIE_NOTICE_POSITIONS = ['bar', 'corner'] as const;

const FORBIDDEN_IN_URL = /[\p{C}\s"'<>\\`]/u;

export function isPrivacyUrl(value: string): boolean {
  if (value === '') return true;
  if (!value.startsWith('https://') || FORBIDDEN_IN_URL.test(value)) return false;
  const url = parseUrl(value);
  return (
    url?.protocol === 'https:' &&
    url.username === '' &&
    url.password === '' &&
    url.hostname.includes('.')
  );
}

export const cookieNoticeConfig = z.strictObject({
  position: z.enum(COOKIE_NOTICE_POSITIONS),
  privacyUrl: line(0, LIMITS.url).refine(isPrivacyUrl, 'is not an https address'),
});

export type CookieNoticeConfig = z.infer<typeof cookieNoticeConfig>;

export const privacyLinkOf = (config: CookieNoticeConfig): string | undefined =>
  config.privacyUrl !== '' && isPrivacyUrl(config.privacyUrl) ? config.privacyUrl : undefined;
