import type { ModelId } from './models.ts';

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
