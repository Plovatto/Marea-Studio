import { askPanel, messageSchema } from '@marea/ai';
import {
  answerIntent,
  assistantChoices,
  assistantIntentSchema,
  totalsForModel,
  type AssistantIntent,
  type PanelTotals,
} from '@marea/apps-kit';
import {
  acceptAssistantNotice,
  completePageRun,
  DbError,
  getSite,
  hasAcceptedAssistantNotice,
  readSiteOwnerId,
  requestIdSchema,
  type Context,
  type PageRun,
} from '@marea/db';
import type { ErrorCode } from '@marea/i18n';
import { z } from 'zod';
import { allowMemberQuestion } from '../ai/limits.server.ts';
import { modelAccess, runAiTaskOn, type AiRun, type GeminiKey } from '../ai/run.server.ts';
import { parseJson, parseSiteRequest, refuse } from '../sites/json.server.ts';
import { openPanel, scopeOf } from './panel.server.ts';
import { panelCards } from './plans-panel.server.ts';

const MAX_BODY_BYTES = 8 * 1024;

const bodySchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('accept') }),
  z.strictObject({ kind: z.literal('ask'), requestId: requestIdSchema, message: messageSchema }),
]);

const storedSchema = z.strictObject({ intent: assistantIntentSchema });

const unclear = 'assistant.not_understood';

type Asked = { ok: true; intent: AssistantIntent } | { ok: false; error: ErrorCode };

async function openedPanel(userId: string, rawSiteId: string | undefined) {
  try {
    return (await openPanel(userId, rawSiteId)).panel;
  } catch (error) {
    if (error instanceof Response && error.status === 404) return undefined;
    throw error;
  }
}

async function readSiteOf(context: Context, siteId: string) {
  try {
    return await getSite(context, siteId);
  } catch (error) {
    if (error instanceof DbError && error.code === 'NOT_FOUND') return undefined;
    throw error;
  }
}

const respond = (intent: AssistantIntent, totals: PanelTotals) =>
  Response.json(answerIntent(intent, totals));

async function ask(message: string, totals: PanelTotals, key: GeminiKey): Promise<Asked> {
  try {
    const result = await askPanel({
      message,
      choices: assistantChoices(),
      totals: totalsForModel(totals),
      ...modelAccess(key),
    });
    if (!result.ok) {
      return { ok: false, error: result.error === 'ai.answer_invalid' ? unclear : result.error };
    }
    const intent = assistantIntentSchema.safeParse(result.intent);
    return intent.success ? { ok: true, intent: intent.data } : { ok: false, error: unclear };
  } catch {
    console.error('panel assistant request failed');
    return { ok: false, error: 'error.unexpected' };
  }
}

async function answerAndStore(run: AiRun, message: string, totals: PanelTotals, key: GeminiKey) {
  const asked = await ask(message, totals, key);
  if (!asked.ok) return run.fail(asked.error);
  const stored = await completePageRun(run.context, {
    requestId: run.requestId,
    result: JSON.stringify({ intent: asked.intent }),
  });
  return stored ? respond(asked.intent, totals) : run.replay();
}

function replay({ result }: PageRun, totals: PanelTotals) {
  const stored = storedSchema.safeParse(result === null ? null : parseJson(result));
  return stored.success ? respond(stored.data.intent, totals) : refuse(409, 'ai.request_conflict');
}

export async function assistantState(userId: string, rawSiteId: string | undefined) {
  const panel = await openedPanel(userId, rawSiteId);
  if (!panel) return refuse(404, 'site.not_found');
  const accepted = await hasAcceptedAssistantNotice(scopeOf(), panel.siteId, userId);
  return Response.json({ accepted });
}

export async function assistantFromRequest(
  request: Request,
  userId: string,
  rawSiteId: string | undefined,
) {
  const parsed = await parseSiteRequest(request, rawSiteId, bodySchema, MAX_BODY_BYTES);
  if (parsed instanceof Response) return parsed;
  const panel = await openedPanel(userId, parsed.siteId);
  if (!panel) return refuse(404, 'site.not_found');
  const scope = scopeOf();
  const { data } = parsed;
  if (data.kind === 'accept') {
    const saved = await acceptAssistantNotice(scope, panel.siteId, userId);
    return saved ? Response.json({ accepted: true }) : refuse(404, 'site.not_found');
  }
  if (!(await hasAcceptedAssistantNotice(scope, panel.siteId, userId))) {
    return refuse(403, 'assistant.notice_required');
  }
  const ownerId = await readSiteOwnerId(scope, panel.siteId);
  if (!ownerId) return refuse(404, 'site.not_found');
  const totals = await panelCards(panel);
  const mayAsk = async (): Promise<ErrorCode | undefined> =>
    panel.role === 'owner' || (await allowMemberQuestion(panel.siteId))
      ? undefined
      : 'assistant.daily_limit';
  return runAiTaskOn(
    ownerId,
    {
      action: 'adjust',
      requestId: data.requestId,
      siteId: panel.siteId,
      done: (run) => replay(run, totals),
      refusal: mayAsk,
      execute: (run, _site, key) => answerAndStore(run, data.message, totals, key),
    },
    readSiteOf,
  );
}
