import {
  createGeminiCaller,
  createPage,
  creditsFor,
  descriptionSchema,
  DESCRIPTION_MAX,
  DESCRIPTION_MIN,
  kvExhaustionStore,
  ownKeyStore,
  PAGE_RUN_LEASE_MS,
  QUOTA_MINIMUM,
  quotaDay,
  REFUNDS_PER_DAY,
} from '@marea/ai';
import {
  DbError,
  failPageRun,
  finishPageRun,
  getSite,
  readDraft,
  readPageRun,
  requestIdSchema,
  saveDraft,
  startPageRun,
  type Context,
  type PageRun,
  type PageRunStart,
} from '@marea/db';
import { ERROR_CODES, type ErrorCode } from '@marea/i18n';
import type { Site } from '@marea/schema';
import { z } from 'zod';
import { appEnv } from '../auth/services.server.ts';
import { createSection, newSectionId } from '../lib/sections.ts';
import { contextFor } from '../sites/context.server.ts';
import { defaultSite } from '../sites/default-site.ts';
import { orNotFound, ownedSiteId, parseSiteRequest, refuse } from '../sites/json.server.ts';
import { aiStatus, refreshDailyQuota } from './credits.server.ts';
import { resolveGeminiKey } from './key.server.ts';

const MAX_BODY_BYTES = 8 * 1024;

const startSchema = z.strictObject({ requestId: requestIdSchema, description: descriptionSchema });

const errorCodeSchema = z.enum(ERROR_CODES);

const STATUS: Partial<Record<ErrorCode, number>> = {
  'site.not_found': 404,
  'ai.busy': 409,
  'ai.stale': 409,
  'ai.request_conflict': 409,
  'ai.quota_reached': 429,
  'ai.exhausted': 503,
  'ai.unavailable': 503,
  'ai.key_rejected': 422,
  'ai.blocked': 422,
  'ai.answer_invalid': 422,
};

const NOT_STARTED: Record<Exclude<PageRunStart['kind'], 'started' | 'repeat'>, ErrorCode> = {
  busy: 'ai.busy',
  quota: 'ai.quota_reached',
  conflict: 'ai.request_conflict',
  missing: 'site.not_found',
};

const SAVE_ERRORS: Partial<Record<DbError['code'], ErrorCode>> = {
  CONFLICT: 'ai.stale',
  NOT_FOUND: 'site.not_found',
  FOREIGN_IMAGE: 'ai.answer_invalid',
};

interface Run {
  context: Context;
  requestId: string;
}

const answer = (error: ErrorCode, refunded = false) =>
  refuse(STATUS[error] ?? 500, error, refunded ? { refunded: 1 } : undefined);

const created = (siteId: string) => Response.json({ siteId });

async function fail(run: Run, error: ErrorCode) {
  const { refunded } = await failPageRun(run.context, {
    requestId: run.requestId,
    error,
    refundLimit: REFUNDS_PER_DAY,
  });
  return answer(error, refunded);
}

function repeat(run: Run, earlier: PageRun, liveSince: number) {
  if (earlier.status === 'created') return created(earlier.siteId);
  if (earlier.status === 'failed') {
    const error = errorCodeSchema.catch('error.unexpected').parse(earlier.error);
    return answer(error, earlier.refunded === 1);
  }
  if (earlier.startedAt > liveSince) return answer('ai.busy');
  return fail(run, 'ai.unavailable');
}

export function loadStart(userId: string, rawSiteId: string | undefined) {
  const siteId = ownedSiteId(rawSiteId);
  return orNotFound(async () => {
    const { id, name } = await getSite(contextFor(userId), siteId);
    const ai = await aiStatus(userId);
    return { id, name, descriptionMin: DESCRIPTION_MIN, descriptionMax: DESCRIPTION_MAX, ...ai };
  });
}

async function readOwned(context: Context, siteId: string) {
  try {
    const { name } = await getSite(context, siteId);
    return { name, ...(await readDraft(context, siteId)) };
  } catch (error) {
    if (error instanceof DbError && error.code === 'NOT_FOUND') return undefined;
    throw error;
  }
}

async function build(
  siteId: string,
  draft: { name: string; site: Site },
  description: string,
  key: { apiKey: string; own: boolean },
) {
  const locale = draft.site.i18n.main;
  try {
    return await createPage({
      base: defaultSite(draft.name, locale),
      description,
      call: createGeminiCaller({ apiKey: key.apiKey }),
      store: key.own ? ownKeyStore : kvExhaustionStore(appEnv().SITE_HOSTS),
      ctx: {
        siteId,
        newId: newSectionId,
        sectionDefaults: (type) => createSection(type, newSectionId(), locale),
      },
    });
  } catch {
    console.error('page creation failed');
    return { ok: false, error: 'error.unexpected' } as const;
  }
}

async function save(run: Run, siteId: string, site: Site, rev: number) {
  try {
    await saveDraft(run.context, siteId, site, rev);
  } catch (error) {
    const known = error instanceof DbError ? SAVE_ERRORS[error.code] : undefined;
    if (!known) console.error('page creation save failed');
    return fail(run, known ?? 'error.unexpected');
  }
  await finishPageRun(run.context, run.requestId);
  return created(siteId);
}

export async function startFromRequest(
  request: Request,
  userId: string,
  rawSiteId: string | undefined,
) {
  const parsed = await parseSiteRequest(request, rawSiteId, startSchema, MAX_BODY_BYTES);
  if (parsed instanceof Response) return parsed;
  const { siteId, data } = parsed;
  const run = { context: contextFor(userId), requestId: data.requestId };
  const now = Date.now();
  const liveSince = now - PAGE_RUN_LEASE_MS;
  const earlier = await readPageRun(run.context, data.requestId);
  if (earlier) return repeat(run, earlier, liveSince);
  const draft = await readOwned(run.context, siteId);
  if (!draft) return answer('site.not_found');
  const key = await resolveGeminiKey(userId);
  if (!key) return answer('ai.unavailable');
  const own = key.source === 'own';
  if (!own) await refreshDailyQuota(now);
  const start = await startPageRun(run.context, {
    requestId: data.requestId,
    siteId,
    day: quotaDay(now),
    credits: own ? 0 : creditsFor('create_page'),
    fallbackQuota: QUOTA_MINIMUM,
    liveSince,
  });
  if (start.kind === 'repeat') return repeat(run, start.run, liveSince);
  if (start.kind !== 'started') return answer(NOT_STARTED[start.kind]);
  const page = await build(siteId, draft, data.description, { apiKey: key.apiKey, own });
  if (!page.ok) return fail(run, page.error);
  return save(run, siteId, page.site, draft.rev);
}
