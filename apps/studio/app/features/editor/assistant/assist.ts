import { talkSchema, type AssistDepth, type Clarified } from '@marea/ai/browser';
import type { CustomStyleKind } from '@marea/schema';
import { z } from 'zod';
import { postJson } from '../../../lib/post-json.ts';

export interface AssistRequest {
  requestId: string;
  rev: number;
  message: string;
  style?: CustomStyleKind;
  clarified?: Clarified;
  depth?: AssistDepth;
}

const assistReplySchema = z.object({
  calls: z.array(z.object({ name: z.string(), args: z.unknown() })),
  reply: z.string().nullable(),
  limited: z.boolean(),
  talk: talkSchema.nullable(),
  usage: z.object({ used: z.int().min(0), quota: z.int().min(0) }),
});

export const sendAssist = (url: string) => (request: AssistRequest) =>
  postJson(url, request, assistReplySchema);

export type Assist = ReturnType<typeof sendAssist>;
