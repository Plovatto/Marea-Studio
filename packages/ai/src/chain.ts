import type { ErrorCode } from '@marea/i18n';
import {
  failure,
  refusedProfile,
  relax,
  type FailureKind,
  type ModelAnswer,
  type ModelCaller,
  type ModelRequest,
  type Part,
} from './model.ts';
import { ATTEMPT_TIMEOUT_MS, MODEL_CHAINS, type ModelId, type TaskKind } from './models.ts';
import { nextQuotaReset } from './reset.ts';
import type { ExhaustionStore } from './store.ts';

type ChainError = Extract<
  ErrorCode,
  'ai.exhausted' | 'ai.unavailable' | 'ai.key_rejected' | 'ai.blocked' | 'error.unexpected'
>;

export type ChainResult =
  { ok: true; model: ModelId; parts: Part[]; relaxed?: true } | { ok: false; error: ChainError };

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

export async function runChain(options: ChainOptions, request: ModelRequest): Promise<ChainResult> {
  const now = options.now ?? Date.now;
  let exhausted = true;
  let current = request;
  for (const model of options.models ?? MODEL_CHAINS[options.kind]) {
    options.signal?.throwIfAborted();
    if (await options.store.isExhausted(model, now())) continue;
    let answer = await attempt(options, model, current);
    if (refusedProfile(answer, current)) {
      current = relax(request);
      answer = await attempt(options, model, current);
    }
    if (answer.ok) {
      return {
        ok: true,
        model,
        parts: answer.parts,
        ...(current !== request && { relaxed: true }),
      };
    }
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
