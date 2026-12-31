import {
  findLiveVersion,
  getSite,
  readDraft,
  revSchema,
  saveValidDraft,
  type Context,
} from '@marea/db';
import type { ErrorCode } from '@marea/i18n';
import { fitsLimits, LIMITS, styleOverBudget } from '@marea/schema';
import { migrate, SiteError, type SiteErrorCode, type ValidSite } from '@marea/schema/migrations';
import { z } from 'zod';
import { addressOf } from '@marea/schema';
import { aiStatus } from '../ai/credits.server.ts';
import { appEnv } from '../auth/services.server.ts';
import { readTextUpTo } from '../lib/read-up-to.ts';
import { answerDbError, parseJson, refuse, type DbErrorMap } from '../lib/responses.server.ts';
import { contextFor } from './context.server.ts';
import { orNotFound, ownedSiteId, siteIdOf } from './json.server.ts';
import { publicationOf } from './publish.server.ts';

export const MAX_BODY_BYTES = LIMITS.siteBytes + 1024;

const body = z.strictObject({ rev: revSchema, site: z.unknown() });

const REFUSALS: Record<SiteErrorCode, [number, ErrorCode]> = {
  TOO_LARGE: [413, 'draft.too_large'],
  NEWER_VERSION: [409, 'site.update_required'],
  UNSUPPORTED_VERSION: [400, 'request.invalid'],
  INVALID: [400, 'request.invalid'],
};

const refusalOf = (code: SiteErrorCode, input: unknown) =>
  code === 'INVALID' && styleOverBudget(input)
    ? refuse(413, 'draft.style_too_large')
    : refuse(...REFUSALS[code]);

function upgraded(input: unknown) {
  try {
    return { site: migrate(input) };
  } catch (error) {
    if (error instanceof SiteError) return { refusal: refusalOf(error.code, input) };
    throw error;
  }
}

async function readOpenableDraft(context: Context, siteId: string) {
  try {
    return await readDraft(context, siteId);
  } catch (error) {
    if (error instanceof SiteError && error.code === 'NEWER_VERSION') {
      throw refuse(409, 'site.update_required');
    }
    throw error;
  }
}

export function loadEditor(userId: string, rawSiteId: string | undefined) {
  const siteId = ownedSiteId(rawSiteId);
  const context = contextFor(userId);
  return orNotFound(async () => {
    const { id, name, slug } = await getSite(context, siteId);
    const [{ site, rev }, live, ai] = await Promise.all([
      readOpenableDraft(context, siteId),
      findLiveVersion(context, siteId),
      aiStatus(userId),
    ]);
    const publication = await publicationOf(live, { site, rev });
    const imageOrigin = appEnv().IMAGES_PUBLIC_ORIGIN ?? '';
    return { id, name, site, rev, address: addressOf(slug), publication, imageOrigin, ...ai };
  });
}

const DB_ERRORS: DbErrorMap = {
  NOT_FOUND: [404, 'site.not_found'],
  CONFLICT: [409, 'draft.conflict'],
  FOREIGN_IMAGE: [400, 'request.invalid'],
};

async function save(userId: string, siteId: string, site: ValidSite, rev: number) {
  try {
    return Response.json(await saveValidDraft(contextFor(userId), siteId, site, rev));
  } catch (error) {
    return answerDbError(error, DB_ERRORS, 'draft save failed', siteId);
  }
}

export async function saveFromRequest(
  request: Request,
  userId: string,
  rawSiteId: string | undefined,
) {
  const siteId = siteIdOf(rawSiteId);
  if (!siteId) return refuse(404, 'site.not_found');
  const text = await readTextUpTo(request, MAX_BODY_BYTES);
  if (text === undefined) return refuse(413, 'draft.too_large');
  const parsed = body.safeParse(parseJson(text));
  if (!parsed.success) return refuse(400, 'request.invalid');
  const { site, refusal } = upgraded(parsed.data.site);
  if (refusal) return refusal;
  if (!fitsLimits(site)) return refuse(413, 'draft.too_large');
  return save(userId, siteId, site, parsed.data.rev);
}
