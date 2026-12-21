import type { ToolCall } from '@marea/ai/browser';
import { postJson } from '../../lib/post-json.ts';
import type { AiUsage } from './ai-meter.tsx';

export interface AssistRequest {
  requestId: string;
  rev: number;
  message: string;
}

export interface AssistReply {
  calls: ToolCall[];
  reply: string | null;
  limited: boolean;
  usage: AiUsage;
}

export const sendAssist = (url: string) => (request: AssistRequest) =>
  postJson<AssistReply>(url, request);

export type Assist = ReturnType<typeof sendAssist>;
