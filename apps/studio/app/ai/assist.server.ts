import {
  assist,
  assistAnswerSchema,
  assistCredits,
  assistDepthSchema,
  clarifiedSchema,
  messageSchema,
  type AssistAnswer,
} from '@marea/ai';
import { CUSTOM_STYLE_KINDS, LIMITS, type CustomStyleKind } from '@marea/schema';
import { completePageRun, requestIdSchema, revSchema, type Context, type PageRun } from '@marea/db';
import type { ErrorCode, Locale } from '@marea/i18n';
import { logFailure } from '@marea/worker-kit';
import { z } from 'zod';
import { detectedLocale, resolveLocale } from '../i18n/locale.server.ts';
import { contextFor } from '../sites/context.server.ts';
import { parseJson, refuse } from '../lib/responses.server.ts';
import { parseSiteRequest } from '../sites/json.server.ts';
import { refusalWhenSuspended } from '../sites/suspension.server.ts';
import { creditUsage } from './credits.server.ts';
import {
  modelAccess,
  runAiTask,
  type AiRun,
  type GeminiKey,
  type OwnedDraft,
} from './run.server.ts';

const MAX_BODY_BYTES = 8 * 1024;

const assistSchema = z
  .strictObject({
    requestId: requestIdSchema,
    rev: revSchema,
    message: messageSchema,
    style: z.enum(CUSTOM_STYLE_KINDS).optional(),
    clarified: clarifiedSchema.optional(),
    depth: assistDepthSchema.optional(),
  })
  .refine(
    ({ style, clarified, depth }) =>
      style === undefined || (clarified === undefined && depth === undefined),
  );

function refusalFor(draft: OwnedDraft, rev: number, style: CustomStyleKind | undefined) {
  if (draft.rev !== rev) return 'ai.stale';
  const full = style !== undefined && draft.site.customStyles[style].length >= LIMITS.customStyles;
  return full ? 'ai.catalog_full' : undefined;
}

async function respond(context: Context, answer: AssistAnswer) {
  return Response.json({ ...answer, usage: await creditUsage(context, Date.now()) });
}

async function withUsage(response: Response, context: Context) {
  if (response.ok) return response;
  const { error, params } = await response.json<{
    error: ErrorCode;
    params?: Record<string, number>;
  }>();
  if (params?.refunded) return refuse(response.status, error, params);
  const usage = await creditUsage(context, Date.now());
  return refuse(response.status, error, { ...params, ...usage });
}

type Asked = Pick<z.infer<typeof assistSchema>, 'message' | 'style' | 'clarified' | 'depth'> & {
  locale: Locale;
};

async function localeOf(request: Request, userId: string): Promise<Locale> {
  try {
    return await resolveLocale(request, { id: userId });
  } catch (error) {
    logFailure('assistant locale lookup failed', error, userId);
    return detectedLocale(request.headers);
  }
}

async function ask(draft: OwnedDraft, asked: Asked, key: GeminiKey, userId: string) {
  try {
    return await assist({ site: draft.site, ...asked, ...modelAccess(key) });
  } catch (error) {
    logFailure('assistant request failed', error, userId);
    return { ok: false, error: 'error.unexpected' } as const;
  }
}

async function answerAndStore(run: AiRun, draft: OwnedDraft, asked: Asked, key: GeminiKey) {
  const result = await ask(draft, asked, key, run.context.userId);
  if (!result.ok) return run.fail(result.error);
  const stored = await completePageRun(run.context, {
    requestId: run.requestId,
    result: JSON.stringify(result.answer),
  });
  return stored ? respond(run.context, result.answer) : run.replay();
}

export async function assistFromRequest(
  request: Request,
  userId: string,
  rawSiteId: string | undefined,
) {
  const parsed = await parseSiteRequest(request, rawSiteId, assistSchema, MAX_BODY_BYTES);
  if (parsed instanceof Response) return parsed;
  const { siteId, data } = parsed;
  const suspended = await refusalWhenSuspended(userId, siteId);
  if (suspended) return suspended;
  const { message, style, clarified, depth } = data;
  const locale = await localeOf(request, userId);
  const replay = ({ result }: PageRun) =>
    result === null
      ? refuse(409, 'ai.request_conflict')
      : respond(contextFor(userId), assistAnswerSchema.parse(parseJson(result)));
  const response = await runAiTask(userId, {
    action: 'adjust',
    credits: assistCredits(depth ?? 'tweak'),
    requestId: data.requestId,
    siteId,
    done: replay,
    refusal: (draft) => refusalFor(draft, data.rev, style),
    execute: (run, draft, key) =>
      answerAndStore(run, draft, { message, style, clarified, depth, locale }, key),
  });
  return withUsage(response, contextFor(userId));
}
