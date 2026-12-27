import { z } from 'zod';
import type { Apps } from './apps.ts';
import { CHECK_THEMES } from './check-protocol.ts';
import { LANGUAGES } from './enums.ts';

const FRAME_PATH = '/verificar/';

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

export const siteNeedsVisitorCheck = (apps: Apps): boolean =>
  apps.plans?.enabled === true ||
  apps.contact_form?.enabled === true ||
  apps.mailing_list?.enabled === true ||
  apps.testimonial_requests?.enabled === true ||
  apps.booking?.enabled === true ||
  apps.statistics?.enabled === true;
