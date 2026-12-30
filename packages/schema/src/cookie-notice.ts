import { z } from 'zod';
import { line } from './fields.ts';
import { LIMITS } from './limits.ts';
import { isPrivacyUrl } from './privacy-link.ts';

export const COOKIE_NOTICE_POSITIONS = ['bar', 'corner'] as const;

export const cookieNoticeConfig = z.strictObject({
  position: z.enum(COOKIE_NOTICE_POSITIONS),
  privacyUrl: line(0, LIMITS.url).refine(isPrivacyUrl, 'is not an https address'),
});

export type CookieNoticeConfig = z.infer<typeof cookieNoticeConfig>;
