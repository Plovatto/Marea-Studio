import { z } from 'zod';
import { talkSchema } from './talk/schemas.ts';
import { MAX_TOOL_CALLS } from './tools/run.ts';

export const assistAnswerSchema = z.strictObject({
  calls: z.array(z.strictObject({ name: z.string(), args: z.unknown() })).max(MAX_TOOL_CALLS),
  reply: z.string().nullable(),
  limited: z.boolean(),
  talk: talkSchema.nullable().default(null),
});

export type AssistAnswer = z.infer<typeof assistAnswerSchema>;
