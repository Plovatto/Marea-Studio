import { z } from 'zod';
import type { CustomStyleKind, Site } from '@marea/schema';
import type { ChainResult } from './chain.ts';
import { messageSchema } from './message.ts';
import { modelText } from './model-text.ts';
import { toolCalls, type ModelCaller, type ModelRequest, type Part } from './model.ts';
import { lookForModel, OWN_STYLE_TOOL, ownStyleTools } from './own-style.ts';
import { GENERATION_PROFILES } from './profiles.ts';
import { assistSystem } from './prompts/assist.ts';
import { pageForModel } from './prompts/build.ts';
import { ownStyleSystem } from './prompts/own-style.ts';
import { askWithRepair, type Judgement } from './repair.ts';
import type { ExhaustionStore } from './store.ts';
import { callProblems } from './tools/hints.ts';
import { findTool, toolDeclarations } from './tools/registry.ts';
import type { ToolCall } from './tools/types.ts';
import { MAX_TOOL_CALLS } from './tools/run.ts';

export const REPLY_MAX = 600;
export const ANSWER_MAX_CHARS = 32_000;

export const assistAnswerSchema = z.strictObject({
  calls: z.array(z.strictObject({ name: z.string(), args: z.unknown() })).max(MAX_TOOL_CALLS),
  reply: z.string().nullable(),
  limited: z.boolean(),
});

export type AssistAnswer = z.infer<typeof assistAnswerSchema>;

export type AssistError =
  Extract<ChainResult, { ok: false }>['error'] | 'ai.answer_invalid' | 'ai.tool_unknown';

export type AssistResult =
  { ok: true; answer: AssistAnswer; model: string } | { ok: false; error: AssistError };

export interface AssistOptions {
  site: Site;
  message: string;
  style?: CustomStyleKind | undefined;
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

function assistRequest({ site, style }: AssistOptions, message: string): ModelRequest {
  const request = modelText('Request', message);
  if (style !== undefined) {
    const look = modelText('Current look', lookForModel(site, style));
    return {
      task: 'own_style',
      system: ownStyleSystem(style),
      contents: [{ role: 'user', parts: [look, request] }],
      tools: ownStyleTools(style),
    };
  }
  const page = modelText('Current page', pageForModel(site));
  return {
    task: 'assist',
    system: assistSystem(site.i18n.main),
    contents: [{ role: 'user', parts: [page, request] }],
    tools: toolDeclarations(),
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

function judgeAnswer({ site, style }: AssistOptions, parts: readonly Part[]): Judgement<Verdict> {
  const asked = toolCalls(parts);
  if (asked.some((call) => !findTool(call.name))) {
    return { value: { error: 'ai.tool_unknown' }, problems: [] };
  }
  const calls = wantedCalls(asked, style);
  const reply = replyOf(parts);
  if (calls.length === 0 && (style !== undefined || reply === null)) {
    return { problems: [nothingUsable(style)] };
  }
  const answer = {
    calls: calls.slice(0, MAX_TOOL_CALLS),
    reply,
    limited: calls.length > MAX_TOOL_CALLS,
  };
  if (JSON.stringify(answer).length > ANSWER_MAX_CHARS) {
    return { problems: ['the answer was too long'] };
  }
  return { value: { answer }, problems: answer.calls.flatMap((call) => callProblems(site, call)) };
}

export async function assist(options: AssistOptions): Promise<AssistResult> {
  const message = messageSchema.safeParse(options.message);
  if (!message.success) return { ok: false, error: 'ai.answer_invalid' };
  const request = assistRequest(options, message.data);
  const { chain } = GENERATION_PROFILES[options.style === undefined ? 'assist' : 'own_style'];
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
