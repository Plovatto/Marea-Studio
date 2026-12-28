import type { AssistDepth, Clarified, Talk, ToolCall } from '@marea/ai/browser';
import type { CustomStyleKind } from '@marea/schema';
import { postJson } from '../../lib/post-json.ts';
import type { AiUsage } from '../../components/ai-meter.tsx';

export interface AssistRequest {
  requestId: string;
  rev: number;
  message: string;
  style?: CustomStyleKind;
  clarified?: Clarified;
  depth?: AssistDepth;
}

export interface AssistReply {
  calls: ToolCall[];
  reply: string | null;
  limited: boolean;
  talk: Talk | null;
  usage: AiUsage;
}

export const sendAssist = (url: string) => (request: AssistRequest) =>
  postJson<AssistReply>(url, request);

export type Assist = ReturnType<typeof sendAssist>;
