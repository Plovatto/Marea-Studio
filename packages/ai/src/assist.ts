import { z } from 'zod';
import type { Locale } from '@marea/i18n';
import type { CustomStyleKind, Site } from '@marea/schema';
import type { ChainResult } from './chain.ts';
import type { AssistDepth } from './credits.ts';
import { messageSchema } from './message.ts';
import { modelText } from './model-text.ts';
import { toolCalls, type ModelCaller, type ModelRequest, type Part } from './model.ts';
import { lookForModel, OWN_STYLE_TOOL, ownStyleTools } from './own-style.ts';
import { GENERATION_PROFILES, type ModelTask } from './profiles.ts';
import { assistSystem } from './prompts/assist.ts';
import { pageForModel } from './prompts/build.ts';
import { ownStyleSystem } from './prompts/own-style.ts';
import { purposeParts } from './prompts/purpose.ts';
import { askWithRepair, type Judgement } from './repair.ts';
import type { ExhaustionStore } from './store.ts';
import { splitTalk, talkTools } from './talk/read.ts';
import { talkSchema, type Clarified, type TalkTool } from './talk/schemas.ts';
import { callProblems, ruleProblems } from './tools/hints.ts';
import { findTool, toolDeclarations } from './tools/registry.ts';
import type { ToolCall } from './tools/types.ts';
import { MAX_TOOL_CALLS } from './tools/run.ts';

export const REPLY_MAX = 600;

const ASSIST_TALK: readonly TalkTool[] = ['answer_help', 'ask_clarification', 'cannot_do'];
const CLARIFIED_TALK: readonly TalkTool[] = ['answer_help', 'cannot_do'];
const STYLE_TALK: readonly TalkTool[] = ['cannot_do'];
export const ANSWER_MAX_CHARS = 32_000;

export const assistAnswerSchema = z.strictObject({
  calls: z.array(z.strictObject({ name: z.string(), args: z.unknown() })).max(MAX_TOOL_CALLS),
  reply: z.string().nullable(),
  limited: z.boolean(),
  talk: talkSchema.nullable().default(null),
});

export type AssistAnswer = z.infer<typeof assistAnswerSchema>;

export type AssistError =
  Extract<ChainResult, { ok: false }>['error'] | 'ai.answer_invalid' | 'ai.tool_unknown';

export type AssistResult =
  { ok: true; answer: AssistAnswer; model: string } | { ok: false; error: AssistError };

export interface AssistOptions {
  site: Site;
  message: string;
  locale: Locale;
  style?: CustomStyleKind | undefined;
  clarified?: Clarified | undefined;
  depth?: AssistDepth | undefined;
  siteId?: string | undefined;
  call: ModelCaller;
  store: ExhaustionStore;
  signal?: AbortSignal | undefined;
}

function wantedCalls(calls: ToolCall[], style: CustomStyleKind | undefined) {
  if (style === undefined) return calls;
  const args = z.object({ kind: z.literal(style) });
  return calls
    .filter((call) => call.name === OWN_STYLE_TOOL && args.safeParse(call.args).success)
    .slice(0, 1);
}

function taskOf({ style, depth }: AssistOptions): ModelTask {
  if (style !== undefined) return 'own_style';
  return depth === 'redesign' ? 'restyle' : 'assist';
}

function offeredTalk({ style, clarified }: AssistOptions) {
  if (style !== undefined) return STYLE_TALK;
  return clarified === undefined ? ASSIST_TALK : CLARIFIED_TALK;
}

const withAnswer = (message: string, clarified: Clarified | undefined) =>
  clarified === undefined
    ? message
    : [
        message,
        `You asked about it: ${clarified.question}`,
        `The answer of the owner: ${clarified.option}`,
      ].join('\n');

function assistRequest(options: AssistOptions, message: string): ModelRequest {
  const { site, style, locale, clarified } = options;
  const request = modelText('Request', withAnswer(message, clarified));
  const talk = talkTools(...offeredTalk(options));
  if (style !== undefined) {
    const look = modelText('Current look', lookForModel(site, style));
    return {
      task: taskOf(options),
      system: ownStyleSystem(style),
      contents: [{ role: 'user', parts: [look, ...purposeParts(site), request] }],
      tools: [...ownStyleTools(style), ...talk],
    };
  }
  const page = modelText('Current page', pageForModel(site));
  return {
    task: taskOf(options),
    system: assistSystem(site.i18n.main, locale),
    contents: [{ role: 'user', parts: [page, ...purposeParts(site), request] }],
    tools: [...toolDeclarations(), ...talk],
  };
}

function replyOf(parts: readonly Part[]): string | null {
  const text = parts
    .flatMap((part) => ('text' in part ? [part.text] : []))
    .join(' ')
    .trim();
  return text === '' ? null : Array.from(text).slice(0, REPLY_MAX).join('');
}

type Verdict = { answer: AssistAnswer } | { error: 'ai.tool_unknown' };

const nothingUsable = (style: CustomStyleKind | undefined) =>
  style === undefined
    ? 'no tool was called and nothing was said'
    : `${OWN_STYLE_TOOL} was not called with kind "${style}"`;

function judgeAnswer(options: AssistOptions, parts: readonly Part[]): Judgement<Verdict> {
  const { site, style } = options;
  const {
    calls: asked,
    mayChange,
    talk,
    problems,
  } = splitTalk(toolCalls(parts), offeredTalk(options));
  if (asked.some((call) => !findTool(call.name))) {
    return { value: { error: 'ai.tool_unknown' }, problems: [] };
  }
  const calls = mayChange ? wantedCalls(asked, style) : [];
  const reply = replyOf(parts);
  if (calls.length === 0 && talk === null && (style !== undefined || reply === null)) {
    return { problems: problems.length > 0 ? problems : [nothingUsable(style)] };
  }
  const answer = {
    calls: calls.slice(0, MAX_TOOL_CALLS),
    reply,
    limited: calls.length > MAX_TOOL_CALLS,
    talk,
  };
  if (JSON.stringify(answer).length > ANSWER_MAX_CHARS) {
    return { problems: ['the answer was too long'] };
  }
  const refused = answer.calls.flatMap((call) => callProblems(site, call));
  const broken =
    refused.length === 0 && options.siteId !== undefined
      ? ruleProblems(site, answer.calls, options.siteId)
      : [];
  return { value: { answer }, problems: [...problems, ...refused, ...broken] };
}

export async function assist(options: AssistOptions): Promise<AssistResult> {
  const message = messageSchema.safeParse(options.message);
  if (!message.success) return { ok: false, error: 'ai.answer_invalid' };
  const request = assistRequest(options, message.data);
  const { chain } = GENERATION_PROFILES[taskOf(options)];
  const result = await askWithRepair(
    { kind: chain, call: options.call, store: options.store, signal: options.signal },
    request,
    (parts) => judgeAnswer(options, parts),
  );
  if (!result.ok) return result;
  return 'error' in result.value
    ? { ok: false, error: result.value.error }
    : { ok: true, answer: result.value.answer, model: result.model };
}
