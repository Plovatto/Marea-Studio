import {
  createGeminiCaller,
  creditsFor,
  kvExhaustionStore,
  ownKeyStore,
  PAGE_RUN_LEASE_MS,
  QUOTA_MINIMUM,
  quotaDay,
  REFUNDS_PER_DAY,
  type CreditAction,
} from '@marea/ai';
import {
  DbError,
  expireStaleRuns,
  failPageRun,
  getSite,
  readDraft,
  readPageRun,
  startPageRun,
  type Context,
  type PageRun,
  type PageRunStart,
} from '@marea/db';
import { ERROR_CODES, type ErrorCode } from '@marea/i18n';
import type { Site } from '@marea/schema';
import { z } from 'zod';
import { appEnv } from '../auth/services.server.ts';
import { contextFor } from '../sites/context.server.ts';
import { refuse } from '../sites/json.server.ts';
import { refreshDailyQuota } from './credits.server.ts';
import { resolveGeminiKey } from './key.server.ts';
import { allowAiRun } from './limits.server.ts';

const errorCodeSchema = z.enum(ERROR_CODES);

const STATUS: Partial<Record<ErrorCode, number>> = {
  'request.rate_limited': 429,
  'site.not_found': 404,
  'ai.busy': 409,
  'ai.stale': 409,
  'ai.catalog_full': 409,
  'ai.request_conflict': 409,
  'ai.replace_confirm': 409,
  'ai.quota_reached': 429,
  'ai.exhausted': 503,
  'ai.own_key_exhausted': 503,
  'ai.unavailable': 503,
  'ai.key_rejected': 422,
  'ai.blocked': 422,
  'ai.answer_invalid': 422,
  'ai.description_unclear': 422,
  'ai.request_unsupported': 422,
  'ai.tool_unknown': 422,
};

const NOT_STARTED: Record<Exclude<PageRunStart['kind'], 'started' | 'repeat'>, ErrorCode> = {
  busy: 'ai.busy',
  quota: 'ai.quota_reached',
  conflict: 'ai.request_conflict',
  missing: 'site.not_found',
};

export interface OwnedDraft {
  name: string;
  site: Site;
  rev: number;
}

export interface AiRun {
  context: Context;
  requestId: string;
  replay(): Promise<Response>;
  fail(error: ErrorCode): Promise<Response>;
}

export interface AiTask {
  action: CreditAction;
  requestId: string;
  siteId: string;
  done(run: PageRun): Response | Promise<Response>;
  refusal(draft: OwnedDraft): ErrorCode | undefined;
  execute(run: AiRun, draft: OwnedDraft, key: GeminiKey): Promise<Response>;
}

export interface GeminiKey {
  apiKey: string;
  own: boolean;
}

export const modelAccess = (key: GeminiKey) => ({
  call: createGeminiCaller({ apiKey: key.apiKey }),
  store: key.own ? ownKeyStore : kvExhaustionStore(appEnv().SITE_HOSTS),
});

const answer = (error: ErrorCode, refunded = false) =>
  refuse(STATUS[error] ?? 500, error, refunded ? { refunded: 1 } : undefined);

function outcome(task: AiTask, earlier: PageRun) {
  if (earlier.status === 'created') return task.done(earlier);
  if (earlier.status === 'failed') {
    const error = errorCodeSchema.catch('error.unexpected').parse(earlier.error);
    return answer(error, earlier.refunded === 1);
  }
  return answer('ai.busy');
}

function aiRun(context: Context, task: AiTask): AiRun {
  const { requestId } = task;
  const replay = async () => {
    const earlier = await readPageRun(context, requestId);
    return earlier ? outcome(task, earlier) : answer('error.unexpected');
  };
  const fail = async (error: ErrorCode) => {
    const { failed, refunded } = await failPageRun(context, {
      requestId,
      error,
      refundLimit: REFUNDS_PER_DAY,
    });
    return failed ? answer(error, refunded) : replay();
  };
  return { context, requestId, replay, fail };
}

const onOwnKey = (run: AiRun): AiRun => ({
  ...run,
  fail: (error) => run.fail(error === 'ai.exhausted' ? 'ai.own_key_exhausted' : error),
});

function repeat(run: AiRun, task: AiTask, earlier: PageRun, liveSince: number) {
  if (earlier.siteId !== task.siteId || earlier.action !== task.action) {
    return answer('ai.request_conflict');
  }
  if (earlier.status === 'running' && earlier.startedAt <= liveSince) {
    return run.fail('ai.unavailable');
  }
  return outcome(task, earlier);
}

async function readOwned(context: Context, siteId: string): Promise<OwnedDraft | undefined> {
  try {
    const { name } = await getSite(context, siteId);
    const { site, rev } = await readDraft(context, siteId);
    return { name, site, rev };
  } catch (error) {
    if (error instanceof DbError && error.code === 'NOT_FOUND') return undefined;
    throw error;
  }
}

export async function runAiTask(userId: string, task: AiTask): Promise<Response> {
  const context = contextFor(userId);
  const run = aiRun(context, task);
  const { requestId, siteId, action } = task;
  const now = Date.now();
  const liveSince = now - PAGE_RUN_LEASE_MS;
  const earlier = await readPageRun(context, requestId);
  if (earlier) return repeat(run, task, earlier, liveSince);
  const draft = await readOwned(context, siteId);
  if (!draft) return answer('site.not_found');
  const refused = task.refusal(draft);
  if (refused) return answer(refused);
  const key = await resolveGeminiKey(userId);
  if (!key) return answer('ai.unavailable');
  if (!(await allowAiRun(userId))) return answer('request.rate_limited');
  const own = key.source === 'own';
  if (!own) await refreshDailyQuota(now);
  await expireStaleRuns(context, { liveSince, refundLimit: REFUNDS_PER_DAY });
  const start = await startPageRun(context, {
    requestId,
    siteId,
    action,
    day: quotaDay(now),
    credits: own ? 0 : creditsFor(action),
    fallbackQuota: QUOTA_MINIMUM,
    liveSince,
  });
  if (start.kind === 'repeat') return repeat(run, task, start.run, liveSince);
  if (start.kind !== 'started') return answer(NOT_STARTED[start.kind]);
  return task.execute(own ? onOwnKey(run) : run, draft, { apiKey: key.apiKey, own });
}
