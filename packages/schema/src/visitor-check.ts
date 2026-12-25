import { z } from 'zod';
import type { Apps } from './apps.ts';
import { CHECK_ERRORS, CHECK_MESSAGE } from './check-protocol.ts';
import { LANGUAGES } from './enums.ts';

const CHECK_THEMES = ['auto', 'light', 'dark'] as const;

export const CHECK_META = 'marea-check';

const FRAME_PATH = '/verificar/';

const MAX_TOKEN_LENGTH = 2048;

export const checkSiteId = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);

export const checkMessage = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal(CHECK_MESSAGE.token),
    token: z.string().min(1).max(MAX_TOKEN_LENGTH),
    siteId: checkSiteId,
  }),
  z.strictObject({ type: z.literal(CHECK_MESSAGE.reset) }),
  z.strictObject({ type: z.literal(CHECK_MESSAGE.error), code: z.enum(CHECK_ERRORS) }),
]);

export type CheckMessage = z.infer<typeof checkMessage>;

export type CheckTheme = (typeof CHECK_THEMES)[number];

export const checkFramePath = (siteId: string) => `${FRAME_PATH}${siteId}`;

const checkFrameQuery = z.strictObject({
  origin: z.string().max(300),
  lang: z.enum(LANGUAGES).catch('en'),
  theme: z.enum(CHECK_THEMES).catch('auto'),
});

export function readCheckFrameQuery(params: URLSearchParams) {
  const keys = [...params.keys()];
  if (new Set(keys).size !== keys.length) return undefined;
  const parsed = checkFrameQuery.safeParse(Object.fromEntries(params));
  return parsed.success ? parsed.data : undefined;
}

export function checkFrameUrl(
  frame: string,
  query: { origin: string; lang: z.infer<typeof checkFrameQuery>['lang']; theme: CheckTheme },
): string {
  const url = new URL(frame);
  url.search = new URLSearchParams(query).toString();
  return url.toString();
}

export const siteNeedsVisitorCheck = (apps: Apps): boolean =>
  apps.plans?.enabled === true ||
  apps.contact_form?.enabled === true ||
  apps.mailing_list?.enabled === true ||
  apps.testimonial_requests?.enabled === true ||
  apps.booking?.enabled === true ||
  apps.statistics?.enabled === true;
