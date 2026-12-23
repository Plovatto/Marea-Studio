import {
  acceptAnswer,
  charsOf,
  sourceHashOf,
  type Entries,
  type Language,
  type SourceField,
} from '@marea/schema';
import { runChain, type ChainOptions, type ChainResult } from './chain.ts';
import { TRANSLATION_CREDITS, translationCredits } from './credits.ts';
import { modelText } from './model-text.ts';
import {
  failure,
  refusedProfile,
  relax,
  type ModelCaller,
  type ModelRequest,
  type Part,
} from './model.ts';
import type { ModelId } from './models.ts';
import { GENERATION_PROFILES } from './profiles.ts';
import { languageName } from './prompts/languages.ts';
import { translateSystem } from './prompts/translate.ts';
import { repairRequest } from './repair.ts';
import type { ExhaustionStore } from './store.ts';

export type TranslateError =
  | Extract<ChainResult, { ok: false }>['error']
  | 'ai.quota_reached'
  | 'ai.own_key_exhausted'
  | 'translation.output_invalid'
  | 'translation.batch_limit';

const ANSWER_SCHEMA = { type: 'object', additionalProperties: { type: 'string' } };

export interface CreditMeter {
  afford(credits: number): boolean;
  charge(requestId: string, credits: number): Promise<boolean>;
}

export interface LanguageJob {
  language: Language;
  fields: readonly SourceField[];
}

export interface TranslateOptions {
  main: Language;
  terms: readonly string[];
  requestId: string;
  call: ModelCaller;
  store: ExhaustionStore;
  credits: CreditMeter;
  maxCalls?: number | undefined;
  signal?: AbortSignal | undefined;
}

export interface LanguageResult {
  language: Language;
  accepted: Entries;
  error?: TranslateError | undefined;
}

export { charsOf };

export function batchRequestId(
  requestId: string,
  language: Language,
  index: number,
  batch: readonly SourceField[],
) {
  const content = batch.map((field) => `${field.id}:${sourceHashOf(field.text)}`).join('|');
  return `${requestId}-${language}-${String(index)}-${sourceHashOf(content)}`;
}

export function splitBatches(
  fields: readonly SourceField[],
  batchChars: number = TRANSLATION_CREDITS.batchChars,
): SourceField[][] {
  const batches: SourceField[][] = [];
  let size = 0;
  for (const field of fields) {
    const last = batches.at(-1);
    if (last === undefined || size + field.text.length > batchChars) {
      batches.push([field]);
      size = field.text.length;
    } else {
      last.push(field);
      size += field.text.length;
    }
  }
  return batches;
}

const textOf = (parts: readonly Part[]) =>
  parts.flatMap((part) => ('text' in part ? [part.text] : [])).join('');

function requestFor(
  batch: readonly SourceField[],
  language: Language,
  options: TranslateOptions,
): ModelRequest {
  const texts = Object.fromEntries(batch.map((field) => [field.id, field.text]));
  const limits = batch.flatMap(({ id, max }) => (max === undefined ? [] : [[id, max] as const]));
  return {
    task: 'translate',
    system: translateSystem(language),
    json: true,
    schema: ANSWER_SCHEMA,
    tools: [],
    contents: [
      {
        role: 'user',
        parts: [
          modelText('Source language', languageName(options.main)),
          modelText('Target language', languageName(language)),
          modelText('Terms that stay unchanged', JSON.stringify(options.terms)),
          ...(limits.length > 0
            ? [modelText('Maximum characters', JSON.stringify(Object.fromEntries(limits)))]
            : []),
          modelText('Texts', JSON.stringify(texts)),
        ],
      },
    ],
  };
}

interface CallBudget {
  used: number;
  max: number;
  waiting: number;
  schemaRefused: boolean;
}

const plannedCredits = (batches: readonly (readonly SourceField[])[]) => {
  let chars = 0;
  return batches.map((batch) => {
    const before = translationCredits(chars);
    chars += charsOf(batch);
    return translationCredits(chars) - before;
  });
};

interface BatchOutcome {
  entries: Entries;
  error?: TranslateError | undefined;
  stop: boolean;
}

const halt = (error: TranslateError): BatchOutcome => ({ entries: {}, error, stop: true });

interface BatchRun {
  job: LanguageJob;
  options: TranslateOptions;
  budget: CallBudget;
  call: ModelCaller;
  batch: readonly SourceField[];
  index: number;
  credits: number;
}

const REFUSED =
  'answer with one JSON object that has exactly the keys of Texts; a text was missing, too long, had HTML, or lost a placeholder, a listed term, an address or a phone number';

const spare = ({ max, used, waiting }: CallBudget) => max - used - waiting;

async function repairBatch(run: BatchRun, model: ModelId, failed: readonly SourceField[]) {
  const { job, options, budget } = run;
  if (failed.length === 0 || spare(budget) < 1) return undefined;
  const answer = await runChain(
    chainOf(run, [model]),
    relax(repairRequest(requestFor(failed, job.language, options), [REFUSED])),
  );
  return answer.ok ? acceptAnswer(failed, textOf(answer.parts), options.terms) : undefined;
}

const chainOf = ({ call, options }: BatchRun, models?: readonly ModelId[]): ChainOptions => ({
  kind: GENERATION_PROFILES.translate.chain,
  call,
  store: options.store,
  signal: options.signal,
  models,
});

async function acceptedTexts(
  run: BatchRun,
  answer: Extract<ChainResult, { ok: true }>,
): Promise<Entries> {
  const { batch, options } = run;
  const accepted = acceptAnswer(batch, textOf(answer.parts), options.terms)?.accepted ?? {};
  const failed = batch.filter((field) => accepted[field.id] === undefined);
  const repaired = await repairBatch(run, answer.model, failed);
  return { ...accepted, ...repaired?.accepted };
}

async function translateBatch(run: BatchRun): Promise<BatchOutcome> {
  const { job, options, budget, batch, credits } = run;
  if (budget.used >= budget.max) return halt('translation.batch_limit');
  if (!options.credits.afford(credits)) return halt('ai.quota_reached');
  const request = requestFor(batch, job.language, options);
  const answer = await runChain(chainOf(run), budget.schemaRefused ? relax(request) : request);
  budget.waiting -= 1;
  if (!answer.ok) return halt(budget.used >= budget.max ? 'translation.batch_limit' : answer.error);
  const entries = await acceptedTexts(run, answer);
  const count = Object.keys(entries).length;
  if (count === 0) return { entries, error: 'translation.output_invalid', stop: false };
  const requestId = batchRequestId(options.requestId, job.language, run.index, batch);
  if (credits > 0 && !(await options.credits.charge(requestId, credits))) {
    return halt('ai.quota_reached');
  }
  const error = count < batch.length ? 'translation.output_invalid' : undefined;
  return { entries, error, stop: false };
}

async function translateLanguage(
  job: LanguageJob,
  options: TranslateOptions,
  budget: CallBudget,
  call: ModelCaller,
): Promise<LanguageResult> {
  const accepted: Entries = {};
  let error: TranslateError | undefined;
  const batches = splitBatches(job.fields);
  const planned = plannedCredits(batches);
  try {
    for (const [index, batch] of batches.entries()) {
      const credits = planned[index] ?? 0;
      const outcome = await translateBatch({ job, options, budget, call, batch, index, credits });
      Object.assign(accepted, outcome.entries);
      if (outcome.error) error = outcome.error;
      if (outcome.stop) break;
    }
  } catch {
    error = 'error.unexpected';
  }
  return { language: job.language, accepted, error };
}

export function translateLanguages(jobs: readonly LanguageJob[], options: TranslateOptions) {
  const budget: CallBudget = {
    used: 0,
    max: options.maxCalls ?? TRANSLATION_CREDITS.maxCalls,
    waiting: jobs.reduce((total, job) => total + splitBatches(job.fields).length, 0),
    schemaRefused: false,
  };
  const call: ModelCaller = async (model, request, signal) => {
    if (budget.used >= budget.max) return failure('unavailable');
    budget.used += 1;
    const answer = await options.call(model, request, signal);
    if (refusedProfile(answer, request)) budget.schemaRefused = true;
    return answer;
  };
  return Promise.all(jobs.map((job) => translateLanguage(job, options, budget, call)));
}
