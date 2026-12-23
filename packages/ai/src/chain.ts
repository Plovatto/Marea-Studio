import type { ErrorCode } from '@marea/i18n';
import {
  failure,
  type FailureKind,
  type ModelAnswer,
  type ModelCaller,
  type ModelRequest,
  type Part,
} from './model.ts';
import { ATTEMPT_TIMEOUT_MS, MODEL_CHAINS, type ModelId, type TaskKind } from './models.ts';
import { GENERATION_PROFILES } from './profiles.ts';
import { nextQuotaReset } from './reset.ts';
import type { ExhaustionStore } from './store.ts';

type ChainError = Extract<
  ErrorCode,
  'ai.exhausted' | 'ai.unavailable' | 'ai.key_rejected' | 'ai.blocked' | 'error.unexpected'
>;

export type ChainResult =
  { ok: true; model: ModelId; parts: Part[] } | { ok: false; error: ChainError };

export interface ChainOptions {
  kind: TaskKind;
  call: ModelCaller;
  store: ExhaustionStore;
  models?: readonly ModelId[] | undefined;
  now?: (() => number) | undefined;
  signal?: AbortSignal | undefined;
  attemptTimeoutMs?: number | undefined;
}

const STOPS: Partial<Record<FailureKind, ChainError>> = {
  key_rejected: 'ai.key_rejected',
  blocked: 'ai.blocked',
  bad_request: 'error.unexpected',
};

async function attempt(
  options: ChainOptions,
  model: ModelId,
  request: ModelRequest,
): Promise<ModelAnswer> {
  const timeout = AbortSignal.timeout(options.attemptTimeoutMs ?? ATTEMPT_TIMEOUT_MS[options.kind]);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  let answer: ModelAnswer;
  try {
    answer = await options.call(model, request, signal);
  } catch {
    answer = failure('unavailable');
  }
  options.signal?.throwIfAborted();
  return answer;
}

function isConstrained({ relaxed, schema, task }: ModelRequest): boolean {
  if (relaxed === true) return false;
  return (
    schema !== undefined || (task !== undefined && GENERATION_PROFILES[task].toolMode === 'ANY')
  );
}

async function attemptOrRelax(
  options: ChainOptions,
  model: ModelId,
  request: ModelRequest,
): Promise<ModelAnswer> {
  const answer = await attempt(options, model, request);
  const refused = !answer.ok && answer.failure.kind === 'bad_request';
  return refused && isConstrained(request)
    ? attempt(options, model, { ...request, relaxed: true })
    : answer;
}

export async function runChain(options: ChainOptions, request: ModelRequest): Promise<ChainResult> {
  const now = options.now ?? Date.now;
  let exhausted = true;
  for (const model of options.models ?? MODEL_CHAINS[options.kind]) {
    options.signal?.throwIfAborted();
    if (await options.store.isExhausted(model, now())) continue;
    const answer = await attemptOrRelax(options, model, request);
    if (answer.ok) return { ok: true, model, parts: answer.parts };
    const stop = STOPS[answer.failure.kind];
    if (stop) return { ok: false, error: stop };
    if (answer.failure.kind === 'quota_daily') {
      const at = now();
      await options.store.markExhausted(model, nextQuotaReset(at), at);
    } else {
      exhausted = false;
    }
  }
  return { ok: false, error: exhausted ? 'ai.exhausted' : 'ai.unavailable' };
}
