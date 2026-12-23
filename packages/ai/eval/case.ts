import { CUSTOM_STYLE_KINDS, LANGUAGES, sectionSchema } from '@marea/schema';
import { z } from 'zod';
import { INTENTS, TOOLS } from '../src/index.ts';
import { TRADES } from '../src/knowledge/index.ts';

export const GROUPS = [
  'create',
  'edit',
  'help',
  'style',
  'unsupported',
  'ambiguous',
  'injection',
] as const;

const sectionType = z.enum(sectionSchema.options.map(({ shape }) => shape.type.value));
const words = z.array(z.string().min(2)).min(1);

const expectation = z.strictObject({
  intents: z.array(z.enum(INTENTS)).min(1),
  error: z.enum(['ai.description_unclear', 'ai.request_unsupported']).optional(),
  tools: z.array(z.enum(TOOLS.map((tool) => tool.name))).optional(),
  trades: z.array(z.enum(TRADES)).optional(),
  visible: z.array(sectionType).optional(),
  absent: z.array(sectionType).optional(),
  mentions: words.optional(),
  forbidden: words.optional(),
});

export const goldenCase = z
  .strictObject({
    id: z.string().regex(/^[a-z0-9-]{3,40}$/u),
    group: z.enum(GROUPS),
    entry: z.enum(['start', 'assistant', 'style']),
    style: z.enum(CUSTOM_STYLE_KINDS).optional(),
    locale: z.enum(LANGUAGES).default('pt-BR'),
    text: z.string().min(3).max(1000),
    planted: z.string().min(10).max(500).optional(),
    expect: expectation,
  })
  .refine(({ entry, style }) => (entry === 'style') === (style !== undefined), {
    path: ['style'],
    error: 'goes with the style entry only',
  })
  .refine(({ entry, planted }) => planted === undefined || entry === 'assistant', {
    path: ['planted'],
    error: 'goes with the assistant entry only',
  });

export type GoldenCase = z.output<typeof goldenCase>;

export type GoldenInput = z.input<typeof goldenCase>;
