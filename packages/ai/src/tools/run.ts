import type { Site } from '@marea/schema';
import { applyToolCall, refuse, type ApplyResult } from './apply.ts';
import type { ToolCall, ToolContext, ToolState } from './types.ts';

export const MAX_TOOL_CALLS = 12;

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
  let current = state;
  const steps: Step[] = [];
  for (const [index, call] of calls.entries()) {
    const result =
      index < MAX_TOOL_CALLS ? applyToolCall(current, call, ctx) : refuse('ai.tool_limit');
    if (result.ok) current = { site: result.patch.site, rev: current.rev + 1 };
    steps.push({ name: call.name, ...result });
  }
  const undoGroup =
    current.site === state.site ? undefined : { before: state.site, after: current.site };
  return { ...current, steps, undoGroup };
}
