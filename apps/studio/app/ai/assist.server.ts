import { assist, assistAnswerSchema, messageSchema, type AssistAnswer } from '@marea/ai';
import { completePageRun, requestIdSchema, revSchema, type Context, type PageRun } from '@marea/db';
import { z } from 'zod';
import { contextFor } from '../sites/context.server.ts';
import { parseJson, parseSiteRequest, refuse } from '../sites/json.server.ts';
import { creditUsage } from './credits.server.ts';
import {
  modelAccess,
  runAiTask,
  type AiRun,
  type GeminiKey,
  type OwnedDraft,
} from './run.server.ts';

const MAX_BODY_BYTES = 8 * 1024;

const assistSchema = z.strictObject({
  requestId: requestIdSchema,
  rev: revSchema,
  message: messageSchema,
});

async function respond(context: Context, answer: AssistAnswer) {
  return Response.json({ ...answer, usage: await creditUsage(context, Date.now()) });
}

async function ask(draft: OwnedDraft, message: string, key: GeminiKey) {
  try {
    return await assist({ site: draft.site, message, ...modelAccess(key) });
  } catch {
    console.error('assistant request failed');
    return { ok: false, error: 'error.unexpected' } as const;
  }
}

async function answerAndStore(run: AiRun, draft: OwnedDraft, message: string, key: GeminiKey) {
  const result = await ask(draft, message, key);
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
  const replay = ({ result }: PageRun) =>
    result === null
      ? refuse(409, 'ai.request_conflict')
      : respond(contextFor(userId), assistAnswerSchema.parse(parseJson(result)));
  return runAiTask(userId, {
    action: 'adjust',
    requestId: data.requestId,
    siteId,
    done: replay,
    refusal: (draft) => (draft.rev === data.rev ? undefined : 'ai.stale'),
    execute: (run, draft, key) => answerAndStore(run, draft, data.message, key),
  });
}
