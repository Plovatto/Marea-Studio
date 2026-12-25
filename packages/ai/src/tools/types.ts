import type { ErrorCode } from '@marea/i18n';
import type { Site, StyleTarget } from '@marea/schema';

export type Section = Site['sections'][number];

export type SectionType = Section['type'];

export interface ToolContext {
  siteId: string;
  newId(): string;
  sectionDefaults(type: SectionType): Section;
}

export type ToolErrorCode = Extract<
  ErrorCode,
  | 'ai.tool_unknown'
  | 'ai.tool_args_invalid'
  | 'ai.tool_target_missing'
  | 'ai.tool_rejected'
  | 'ai.stale'
  | 'ai.tool_limit'
>;

export type ToolParams = Record<string, string>;

export interface ToolCall {
  name: string;
  args: unknown;
}

export interface ToolState {
  site: Site;
  rev: number;
}

export interface Patch {
  baseRev: number;
  tool: string;
  args: unknown;
  site: Site;
  replaced?: readonly StyleTarget[];
}

export interface Refusal {
  ok: false;
  code: ToolErrorCode;
  params: ToolParams;
}
