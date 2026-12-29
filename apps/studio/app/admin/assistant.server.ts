import { askPanel, creditsFor, messageSchema, QUOTA_MINIMUM } from '@marea/ai';
import {
  actionIntentSchema,
  answerIntent,
  ASSISTANT_NOTICE_VERSION,
  ASSISTANT_REQUEST_PREFIX,
  assistantChoices,
  assistantIntentSchema,
  isActionIntent,
  MAX_CHOICES,
  modulesForModel,
  preparedSchema,
  type ActionIntent,
  type AssistantIntent,
  type PanelTotals,
  type Prepared,
} from '@marea/apps-kit';
import {
  acceptAssistantNotice,
  completePageRun,
  DbError,
  getSite,
  hasAcceptedAssistantNotice,
  isSiteSuspended,
  readSiteOwnerId,
  requestIdSchema,
  type Context,
  type PageRun,
} from '@marea/db';
import type { ErrorCode } from '@marea/i18n';
import { logFailure } from '@marea/worker-kit';
import { z } from 'zod';
import { creditUsage } from '../ai/credits.server.ts';
import { appEnv } from '../auth/services.server.ts';
import { resolveGeminiKey } from '../ai/key.server.ts';
import {
  allowPanelQuestion,
  memberQuestionsReached,
  takeMemberQuestion,
} from '../ai/limits.server.ts';
import { modelAccess, runAiTaskOn, type AiRun, type GeminiKey } from '../ai/run.server.ts';
import { contextFor } from '../sites/context.server.ts';
import { parseJson, refuse } from '../lib/responses.server.ts';
import { parseSiteRequest } from '../sites/json.server.ts';
import { openPanel, scopeOf } from './panel.server.ts';
import { panelCards } from './plans-panel.server.ts';
import { findPersonIds, prepareFor, type PreparingPanel } from './prepared-action.server.ts';

const MAX_BODY_BYTES = 8 * 1024;

const OWNER_RESERVE = QUOTA_MINIMUM;

const OWNER_ONLY_ERRORS: readonly ErrorCode[] = [
  'ai.key_rejected',
  'ai.own_key_exhausted',
  'ai.exhausted',
  'ai.quota_reached',
];

const bodySchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('accept') }),
  z.strictObject({
    kind: z.literal('ask'),
    requestId: z.string().startsWith(ASSISTANT_REQUEST_PREFIX).pipe(requestIdSchema),
    message: messageSchema,
  }),
  z.strictObject({
    kind: z.literal('prepare'),
    intent: actionIntentSchema,
    subscriberId: z.uuid(),
  }),
]);

const storedSchema = z.strictObject({
  intent: assistantIntentSchema,
  ids: z
    .array(z.uuid())
    .max(MAX_CHOICES + 1)
    .optional(),
});

const unclear = 'assistant.not_understood';

type Asked =
  { ok: true; intent: AssistantIntent; search?: string } | { ok: false; error: ErrorCode };

interface Question {
  message: string;
  totals: PanelTotals;
  panel: PreparingPanel;
}

async function openedPanel(userId: string, rawSiteId: string | undefined) {
  try {
    return await openPanel(userId, rawSiteId);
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

const respond = (intent: AssistantIntent, totals: PanelTotals, prepared?: Prepared) => {
  const answer = answerIntent(intent, totals);
  if (!prepared || !answer.available) return Response.json(answer);
  const checked = preparedSchema.safeParse(prepared);
  return checked.success
    ? Response.json({ ...answer, prepared: checked.data })
    : refuse(500, 'error.unexpected');
};

async function ask(
  message: string,
  totals: PanelTotals,
  key: GeminiKey,
  siteId: string,
): Promise<Asked> {
  try {
    const result = await askPanel({
      message,
      choices: assistantChoices(),
      modules: modulesForModel(totals),
      ...modelAccess(key),
    });
    if (!result.ok) {
      return { ok: false, error: result.error === 'ai.answer_invalid' ? unclear : result.error };
    }
    const intent = assistantIntentSchema.safeParse(result.intent);
    if (!intent.success) return { ok: false, error: unclear };
    return {
      ok: true,
      intent: intent.data,
      ...(isActionIntent(intent.data) && result.search ? { search: result.search } : {}),
    };
  } catch (error) {
    logFailure('panel assistant request failed', error, siteId);
    return { ok: false, error: 'error.unexpected' };
  }
}

async function answerAndStore(run: AiRun, question: Question, key: GeminiKey) {
  const { message, totals, panel } = question;
  if (panel.role !== 'owner' && !(await takeMemberQuestion(panel.siteId))) {
    return run.fail('assistant.daily_limit');
  }
  const asked = await ask(message, totals, key, panel.siteId);
  if (!asked.ok) return run.fail(asked.error);
  const ids =
    isActionIntent(asked.intent) && totals.plans
      ? await findPersonIds(panel, asked.search)
      : undefined;
  const stored = await completePageRun(run.context, {
    requestId: run.requestId,
    result: JSON.stringify({
      intent: asked.intent,
      ...(ids ? { ids } : {}),
    }),
    keepOthers: true,
  });
  return stored ? answered(asked.intent, ids, totals, panel) : run.replay();
}

async function answered(
  intent: AssistantIntent,
  ids: readonly string[] | undefined,
  totals: PanelTotals,
  panel: PreparingPanel,
) {
  const prepared =
    isActionIntent(intent) && ids && totals.plans
      ? await prepareFor(panel, intent, ids)
      : undefined;
  return respond(intent, totals, prepared);
}

function replay({ result }: PageRun, totals: PanelTotals, panel: PreparingPanel) {
  const stored = storedSchema.safeParse(result === null ? null : parseJson(result));
  return stored.success
    ? answered(stored.data.intent, stored.data.ids, totals, panel)
    : refuse(409, 'ai.request_conflict');
}

async function prepareOne(
  panel: PreparingPanel,
  totals: PanelTotals,
  { intent, subscriberId }: { intent: ActionIntent; subscriberId: string },
) {
  if (!totals.plans) return respond(intent, totals);
  const prepared = await prepareFor(panel, intent, [subscriberId]);
  return prepared.kind === 'missing'
    ? refuse(404, 'site.not_found')
    : respond(intent, totals, prepared);
}

async function memberRefusal(ownerId: string, siteId: string): Promise<ErrorCode | undefined> {
  if (await memberQuestionsReached(siteId)) return 'assistant.daily_limit';
  const key = await resolveGeminiKey(ownerId);
  if (key?.source !== 'platform') return undefined;
  const { used, quota } = await creditUsage(contextFor(ownerId), Date.now());
  return quota - used - creditsFor('adjust') < OWNER_RESERVE ? 'ai.quota_reached' : undefined;
}

async function neutralForMembers(response: Response, role: string) {
  if (role === 'owner' || response.ok) return response;
  const { error, params } = await response.clone().json<{
    error: ErrorCode;
    params?: Record<string, number>;
  }>();
  return OWNER_ONLY_ERRORS.includes(error)
    ? refuse(response.status, 'assistant.owner_unavailable', params)
    : response;
}

const noticeAccepted = (siteId: string, userId: string) =>
  hasAcceptedAssistantNotice(scopeOf(), siteId, userId, ASSISTANT_NOTICE_VERSION);

export async function assistantState(userId: string, rawSiteId: string | undefined) {
  const opened = await openedPanel(userId, rawSiteId);
  if (!opened) return refuse(404, 'site.not_found');
  return Response.json({ accepted: await noticeAccepted(opened.panel.siteId, userId) });
}

export async function assistantFromRequest(
  request: Request,
  userId: string,
  rawSiteId: string | undefined,
) {
  const parsed = await parseSiteRequest(request, rawSiteId, bodySchema, MAX_BODY_BYTES);
  if (parsed instanceof Response) return parsed;
  const opened = await openedPanel(userId, parsed.siteId);
  if (!opened) return refuse(404, 'site.not_found');
  const { panel, published } = opened;
  if (await isSiteSuspended(appEnv().DB, panel.siteId)) return refuse(403, 'site.suspended');
  const { data } = parsed;
  if (data.kind === 'accept') {
    const saved = await acceptAssistantNotice(
      scopeOf(),
      panel.siteId,
      userId,
      ASSISTANT_NOTICE_VERSION,
    );
    return saved ? Response.json({ accepted: true }) : refuse(404, 'site.not_found');
  }
  if (!(await noticeAccepted(panel.siteId, userId))) {
    return refuse(403, 'assistant.notice_required');
  }
  const totals = await panelCards(panel);
  const preparing = { siteId: panel.siteId, role: panel.role, published };
  if (data.kind === 'prepare') return prepareOne(preparing, totals, data);
  const ownerId = await readSiteOwnerId(scopeOf(), panel.siteId);
  if (!ownerId) return refuse(404, 'site.not_found');
  const { siteId, role } = panel;
  const response = await runAiTaskOn(
    ownerId,
    {
      action: 'adjust',
      requestId: data.requestId,
      siteId,
      exclusive: false,
      allow: () => allowPanelQuestion(userId),
      done: (run) => replay(run, totals, preparing),
      refusal: () => (role === 'owner' ? undefined : memberRefusal(ownerId, siteId)),
      execute: (run, _site, key) =>
        answerAndStore(run, { message: data.message, totals, panel: preparing }, key),
    },
    readSiteOf,
  );
  return neutralForMembers(response, role);
}
