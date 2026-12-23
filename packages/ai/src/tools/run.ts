import type { Site } from '@marea/schema';
import { applyToolCall, commitPatch, refuse, type ApplyResult } from './apply.ts';
import { findTool } from './registry.ts';
import type { Patch, ToolCall, ToolContext, ToolState } from './types.ts';

export const MAX_TOOL_CALLS = 12;
export const PAGE_TOOL_CALLS = 24;

const UNKNOWN_TOOL_NAME = 'unknown';

export type Step = { name: string } & ApplyResult;

export interface UndoGroup {
  before: Site;
  after: Site;
}

export interface RunResult extends ToolState {
  steps: Step[];
  undoGroup: UndoGroup | undefined;
}

export function runTools(
  state: ToolState,
  calls: readonly ToolCall[],
  ctx: ToolContext,
): RunResult {
  let site = state.site;
  let last: Patch | undefined;
  const steps: Step[] = [];
  for (const [index, call] of calls.entries()) {
    const result =
      index < MAX_TOOL_CALLS
        ? applyToolCall({ site, rev: state.rev }, call, ctx)
        : refuse('ai.tool_limit');
    if (result.ok) {
      site = result.patch.site;
      last = result.patch;
    }
    steps.push({ name: findTool(call.name)?.name ?? UNKNOWN_TOOL_NAME, ...result });
  }
  const saved = last && commitPatch(state, last);
  if (!saved?.ok) return { site, rev: state.rev, steps, undoGroup: undefined };
  return { site, rev: saved.rev, steps, undoGroup: { before: state.site, after: site } };
}
