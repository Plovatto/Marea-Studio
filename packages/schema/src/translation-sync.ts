import { z } from 'zod';
import { line, paragraph } from './fields.ts';
import { LIMITS } from './limits.ts';
import type { TranslationEntry, TranslationStatus } from './translation.ts';
import {
  markupCount,
  protectedTokens,
  sourceHashOf,
  type SourceField,
} from './translation-fields.ts';

export type Entries = Record<string, TranslationEntry>;

const COUNTED: readonly TranslationStatus[] = ['translated', 'manual', 'reviewed'];

export const entryCounts = (entry: TranslationEntry | undefined, text: string) =>
  entry?.sourceHash === sourceHashOf(text) && COUNTED.includes(entry.status);

export interface TranslationPlan {
  send: SourceField[];
  stale: string[];
  drop: string[];
}

export function planTranslation(
  fields: readonly SourceField[],
  entries: Entries = {},
  kept: readonly SourceField[] = fields,
) {
  const plan: TranslationPlan = { send: [], stale: [], drop: [] };
  for (const field of fields) {
    const entry = entries[field.id];
    if (entry === undefined) plan.send.push(field);
    else if (entry.sourceHash !== sourceHashOf(field.text)) {
      if (entry.status === 'translated') plan.send.push(field);
      else if (entry.status !== 'stale') plan.stale.push(field.id);
    }
  }
  const known = new Set(kept.map((field) => field.id));
  plan.drop = Object.keys(entries).filter((id) => !known.has(id));
  return plan;
}

function settle(
  entry: TranslationEntry | undefined,
  fresh: TranslationEntry | undefined,
  hash: string,
): TranslationEntry | undefined {
  const usable = fresh?.sourceHash === hash ? fresh : undefined;
  if (entry === undefined) return usable;
  if (entry.sourceHash === hash) return entry;
  if (entry.status === 'translated') return usable ?? entry;
  return entry.status === 'stale' ? entry : { ...entry, status: 'stale' };
}

export function syncEntries(
  fields: readonly SourceField[],
  entries: Entries = {},
  accepted: Entries = {},
): Entries {
  const next: Entries = {};
  for (const field of fields) {
    const entry = settle(entries[field.id], accepted[field.id], sourceHashOf(field.text));
    if (entry !== undefined) next[field.id] = entry;
  }
  return next;
}

export function progressOf(fields: readonly SourceField[], entries: Entries = {}) {
  const done = fields.filter((field) => entryCounts(entries[field.id], field.text)).length;
  return { done, total: fields.length, complete: done === fields.length };
}

const FENCE = '```';

function unfence(raw: string) {
  let text = raw.trim();
  if (text.startsWith(FENCE)) text = text.slice(FENCE.length).replace(/^json/u, '');
  if (text.endsWith(FENCE)) text = text.slice(0, -FENCE.length);
  return text.trim();
}

const answerSchema = z.record(z.string(), z.unknown());

export const translationTextRule = (kind: SourceField['kind'], max?: number) =>
  kind === 'line' ? line(1, max ?? LIMITS.text) : paragraph(1, max ?? LIMITS.translationText);

function validText(field: SourceField, value: unknown, terms: readonly string[]) {
  const parsed = translationTextRule(field.kind, field.max).safeParse(value);
  if (!parsed.success) return undefined;
  const text = parsed.data;
  const kept = protectedTokens(field.text, terms).every((token) => text.includes(token));
  return kept && markupCount(text) <= markupCount(field.text) ? text : undefined;
}

export interface BatchVerdict {
  accepted: Entries;
  rejected: string[];
}

export function acceptAnswer(
  requested: readonly SourceField[],
  raw: string,
  terms: readonly string[],
): BatchVerdict | undefined {
  let json: unknown;
  try {
    json = JSON.parse(unfence(raw));
  } catch {
    return undefined;
  }
  const answer = answerSchema.safeParse(json);
  if (!answer.success) return undefined;
  const ids = new Set(requested.map((field) => field.id));
  if (Object.keys(answer.data).some((key) => !ids.has(key))) return undefined;
  const verdict: BatchVerdict = { accepted: {}, rejected: [] };
  for (const field of requested) {
    const text = validText(field, answer.data[field.id], terms);
    if (text === undefined) verdict.rejected.push(field.id);
    else {
      verdict.accepted[field.id] = {
        text,
        sourceHash: sourceHashOf(field.text),
        status: 'translated',
      };
    }
  }
  return verdict;
}
