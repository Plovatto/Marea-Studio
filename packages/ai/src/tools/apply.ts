import { ownsImageKeys, siteSchema, type Site } from '@marea/schema';
import { issuePaths } from './define.ts';
import { findTool } from './registry.ts';
import type {
  Patch,
  Refusal,
  ToolCall,
  ToolContext,
  ToolErrorCode,
  ToolParams,
  ToolState,
} from './types.ts';

export type ApplyResult = { ok: true; patch: Patch } | Refusal;

export type CommitResult = { ok: true; site: Site; rev: number } | Refusal;

export const refuse = (code: ToolErrorCode, params: ToolParams = {}): Refusal => ({
  ok: false,
  code,
  params,
});

const withPaths = (tool: string, paths: string[] | undefined): ToolParams =>
  paths === undefined ? { tool } : { tool, paths: paths.join(',') };

export function applyToolCall(state: ToolState, call: ToolCall, ctx: ToolContext): ApplyResult {
  const tool = findTool(call.name);
  if (!tool) return refuse('ai.tool_unknown');
  const attempt = tool.run(state.site, call.args, ctx);
  if ('code' in attempt) return refuse(attempt.code, withPaths(tool.name, attempt.paths));
  const checked = siteSchema.safeParse(attempt.candidate);
  if (!checked.success) {
    return refuse('ai.tool_rejected', withPaths(tool.name, issuePaths(checked.error)));
  }
  if (!ownsImageKeys(checked.data, ctx.siteId)) {
    return refuse('ai.tool_target_missing', { tool: tool.name });
  }
  const patch = {
    baseRev: state.rev,
    tool: tool.name,
    args: attempt.args,
    site: checked.data,
    ...(attempt.replaced && { replaced: attempt.replaced }),
  };
  return { ok: true, patch };
}

export function commitPatch(current: ToolState, patch: Patch): CommitResult {
  if (patch.baseRev !== current.rev) return refuse('ai.stale', { tool: patch.tool });
  return { ok: true, site: patch.site, rev: current.rev + 1 };
}
