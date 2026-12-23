import { fitsLimits, ownsImageKeys, paragraphSchema, siteSchema, type Site } from '@marea/schema';
import type { ChainResult } from './chain.ts';
import { modelText } from './model-text.ts';
import { toolCalls, type ModelCaller, type ModelRequest, type Part } from './model.ts';
import { ATTEMPT_TIMEOUT_MS, MODEL_CHAINS } from './models.ts';
import { GENERATION_PROFILES } from './profiles.ts';
import { pageForModel } from './prompts/build.ts';
import { pageSystem } from './prompts/page.ts';
import { askWithRepair, type Judgement } from './repair.ts';
import type { ExhaustionStore } from './store.ts';
import { callProblems, issueHints } from './tools/hints.ts';
import { findTool, toolDeclarations } from './tools/registry.ts';
import { PAGE_TOOL_CALLS } from './tools/run.ts';
import type { ToolCall, ToolContext } from './tools/types.ts';

export const DESCRIPTION_MIN = 10;
export const DESCRIPTION_MAX = 1000;

const REPAIR_CALLS = 1;

export const PAGE_RUN_LEASE_MS =
  (MODEL_CHAINS.heavy.length + REPAIR_CALLS) * ATTEMPT_TIMEOUT_MS.heavy + 60_000;

export const descriptionSchema = paragraphSchema(DESCRIPTION_MIN, DESCRIPTION_MAX);

export type PageError = Extract<ChainResult, { ok: false }>['error'] | 'ai.answer_invalid';

export type PageResult = { ok: true; site: Site; model: string } | { ok: false; error: PageError };

export interface PageOptions {
  base: Site;
  description: string;
  call: ModelCaller;
  store: ExhaustionStore;
  ctx: ToolContext;
  signal?: AbortSignal | undefined;
}

function pageRequest(base: Site, description: string): ModelRequest {
  return {
    task: 'create_page',
    system: pageSystem(base.i18n.main),
    contents: [
      {
        role: 'user',
        parts: [
          modelText('Starting page', pageForModel(base)),
          modelText('Business description', description),
        ],
      },
    ],
    tools: toolDeclarations(),
  };
}

function applyAll(base: Site, calls: readonly ToolCall[], ctx: ToolContext): unknown {
  let site = base;
  try {
    for (const call of calls) {
      const attempt = findTool(call.name)?.run(site, call.args, ctx);
      if (!attempt || 'code' in attempt) return undefined;
      site = attempt.candidate as Site;
    }
  } catch {
    return undefined;
  }
  return site;
}

function checkWhole(candidate: unknown, siteId: string): Judgement<Site> {
  const parsed = siteSchema.safeParse(candidate);
  if (!parsed.success) return { problems: issueHints('page', parsed.error) };
  if (!ownsImageKeys(parsed.data, siteId)) {
    return { problems: ['page: use only images that are already in it'] };
  }
  return fitsLimits(parsed.data)
    ? { value: parsed.data, problems: [] }
    : { problems: ['page: the result is too large'] };
}

function judgePage({ base, ctx }: PageOptions, parts: readonly Part[]): Judgement<Site> {
  const calls = toolCalls(parts);
  if (calls.some((call) => !findTool(call.name))) return { problems: [] };
  if (calls.length === 0) return { problems: ['no tool was called'] };
  if (calls.length > PAGE_TOOL_CALLS) {
    return { problems: [`more than ${String(PAGE_TOOL_CALLS)} tool calls`] };
  }
  const candidate = applyAll(base, calls, ctx);
  if (candidate !== undefined) return checkWhole(candidate, ctx.siteId);
  const problems = calls.flatMap((call) => callProblems(base, call));
  return { problems: problems.length > 0 ? problems : ['a call does not fit its section'] };
}

export async function createPage(options: PageOptions): Promise<PageResult> {
  const description = descriptionSchema.safeParse(options.description);
  if (!description.success) return { ok: false, error: 'ai.answer_invalid' };
  const { chain } = GENERATION_PROFILES.create_page;
  const answer = await askWithRepair(
    { kind: chain, call: options.call, store: options.store, signal: options.signal },
    pageRequest(options.base, description.data),
    (parts) => judgePage(options, parts),
  );
  return answer.ok ? { ok: true, site: answer.value, model: answer.model } : answer;
}
