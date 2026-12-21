import type { ModelAnswer, ModelCaller } from './model.ts';
import type { ModelId } from './models.ts';

export { failure as fail } from './model.ts';

type FakeStep = ModelAnswer | 'hang' | 'throw';

export type FakeScript = Partial<Record<ModelId, readonly FakeStep[]>>;

export const reply = (text: string): ModelAnswer => ({ ok: true, parts: [{ text }] });

export const callTools = (
  ...calls: readonly { name: string; args: Record<string, unknown> }[]
): ModelAnswer => ({
  ok: true,
  parts: calls.map(({ name, args }) => ({ functionCall: { name, args } })),
});

function play(step: FakeStep, signal: AbortSignal): Promise<ModelAnswer> {
  if (step === 'throw') return Promise.reject(new Error('fake model failed'));
  if (step !== 'hang') return Promise.resolve(step);
  if (signal.aborted) return Promise.reject(new Error('fake model aborted'));
  return new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => {
      reject(new Error('fake model aborted'));
    });
  });
}

export function createFakeCaller(script: FakeScript): { call: ModelCaller; calls: ModelId[] } {
  const calls: ModelId[] = [];
  const played = new Map<ModelId, number>();
  const call: ModelCaller = (model, _request, signal) => {
    calls.push(model);
    const index = played.get(model) ?? 0;
    played.set(model, index + 1);
    const step = script[model]?.[index];
    if (step === undefined) return Promise.reject(new Error(`unexpected call to ${model}`));
    return play(step, signal);
  };
  return { call, calls };
}
