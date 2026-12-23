import type { ModelId } from './models.ts';
import type { ModelTask } from './profiles.ts';
import type { ToolCall } from './tools/types.ts';

export type Part =
  | { text: string }
  | { functionCall: { name: string; args: Record<string, unknown> }; thoughtSignature?: string };

export interface Content {
  role: 'user' | 'model';
  parts: Part[];
}

export interface ToolDeclaration {
  name: string;
  description: string;
  parametersJsonSchema: Record<string, unknown>;
}

export interface ModelRequest {
  system: string;
  contents: Content[];
  tools: readonly ToolDeclaration[];
  json?: boolean | undefined;
  task?: ModelTask | undefined;
  schema?: Record<string, unknown> | undefined;
  relaxed?: boolean | undefined;
}

export type FailureKind =
  'quota_daily' | 'rate' | 'unavailable' | 'key_rejected' | 'blocked' | 'bad_request';

export type ModelAnswer =
  { ok: true; parts: Part[] } | { ok: false; failure: { kind: FailureKind } };

export type ModelCaller = (
  model: ModelId,
  request: ModelRequest,
  signal: AbortSignal,
) => Promise<ModelAnswer>;

export const failure = (kind: FailureKind): ModelAnswer => ({ ok: false, failure: { kind } });

export const relax = (request: ModelRequest): ModelRequest => ({ ...request, relaxed: true });

export const refusedProfile = (answer: ModelAnswer, { task, relaxed }: ModelRequest): boolean =>
  !answer.ok && answer.failure.kind === 'bad_request' && task !== undefined && relaxed !== true;

export const toolCalls = (parts: readonly Part[]): ToolCall[] =>
  parts.flatMap((part) =>
    'functionCall' in part ? [{ name: part.functionCall.name, args: part.functionCall.args }] : [],
  );
