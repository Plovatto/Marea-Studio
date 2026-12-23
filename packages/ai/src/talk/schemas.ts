import { APP_IDS, LANGUAGES, lineSchema, paragraphSchema, sectionSchema } from '@marea/schema';
import { z } from 'zod';
import { CANNOT_REASONS, TRADES } from '../knowledge/index.ts';

const MARKUP = /<\/?[a-z!]/iu;

const hasNoTags = (value: string) => !MARKUP.test(value);
const NO_TAGS = 'must be plain text without tags';

const says = (max: number) =>
  paragraphSchema(1, max).refine(hasNoTags, NO_TAGS).meta({ min: 1, max, multiline: true });

const phrase = (max: number) =>
  lineSchema(1, max).refine(hasNoTags, NO_TAGS).meta({ min: 1, max, multiline: false });

const HELP_STEPS = 8;
const OPTIONS = { min: 2, max: 4 };

const answerHelp = z.strictObject({
  answer: says(600),
  steps: z.array(phrase(240)).max(HELP_STEPS),
});

const question = phrase(200);
const option = phrase(80);

export const clarifiedSchema = z.strictObject({ question, option });

export type Clarified = z.infer<typeof clarifiedSchema>;

const askClarification = z.strictObject({
  question,
  options: z
    .array(option)
    .min(OPTIONS.min)
    .max(OPTIONS.max)
    .refine((options) => new Set(options).size === options.length, 'repeats an option'),
});

const cannotDo = z.strictObject({
  reason: z.enum(CANNOT_REASONS),
  explanation: says(400),
});

const stopPage = z.strictObject({ reason: z.enum(['unclear', 'unsupported']) });

const BRIEF_TEXT = 200;
const BRIEF_LIST = 8;

const briefList = z.array(phrase(BRIEF_TEXT)).max(BRIEF_LIST);

const planPage = z.strictObject({
  trade: z.enum(TRADES),
  offer: phrase(BRIEF_TEXT),
  audience: phrase(BRIEF_TEXT),
  tone: phrase(BRIEF_TEXT),
  language: z.enum(LANGUAGES),
  mood: phrase(BRIEF_TEXT),
  mustHave: briefList,
  mustAvoid: briefList,
  apps: z.array(z.enum(APP_IDS)).max(APP_IDS.length),
  sections: z.array(z.enum(sectionSchema.options.map(({ shape }) => shape.type.value))).max(12),
});

export type PageBrief = z.infer<typeof planPage>;

export const TALK_TOOLS = {
  answer_help: {
    description:
      'Answer a question about how to use Marea Studio. Changes nothing. answer: one or two sentences. steps: the clicks in order, one per entry, without numbers, or an empty list.',
    args: answerHelp,
  },
  ask_clarification: {
    description:
      'Ask the owner one short question before changing anything, with 2 to 4 short answers to pick from.',
    args: askClarification,
  },
  cannot_do: {
    description:
      'Say plainly that a request, or a part of it, cannot be done, why, and the nearest thing that can.',
    args: cannotDo,
  },
  stop_page: {
    description:
      'Stop without building the page: unclear when the description does not say what the business or project is, unsupported when it does not ask for a page about one.',
    args: stopPage,
  },
  plan_page: {
    description:
      'Write down what the description asks for, before building. offer, audience, tone and mood: a few words. mustHave and mustAvoid: only what the owner said. sections: the visible sections in order.',
    args: planPage,
  },
} as const satisfies Record<string, { description: string; args: z.ZodObject }>;

export type TalkTool = keyof typeof TALK_TOOLS;

export const talkSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('answer_help'), ...answerHelp.shape }),
  z.strictObject({ kind: z.literal('ask_clarification'), ...askClarification.shape }),
  z.strictObject({ kind: z.literal('cannot_do'), ...cannotDo.shape }),
]);

export type Talk = z.infer<typeof talkSchema>;
