import { runChain, type ChainOptions, type ChainResult } from './chain.ts';
import type { ModelRequest, Part } from './model.ts';
import type { ModelId } from './models.ts';

const PROBLEMS_SENT = 8;

export interface Judgement<Value> {
  value?: Value | undefined;
  problems: readonly string[];
}

type Settled<Value> =
  | { ok: true; model: ModelId; value: Value }
  | { ok: false; error: Extract<ChainResult, { ok: false }>['error'] | 'ai.answer_invalid' };

export function repairRequest(request: ModelRequest, problems: readonly string[]): ModelRequest {
  const listed = [...new Set(problems)].slice(0, PROBLEMS_SENT).join('; ');
  const text = `Your previous answer was refused by the validator: ${listed}. Answer the whole task again, complete, with every problem fixed.`;
  return {
    ...request,
    contents: request.contents.map((content, index) =>
      index === request.contents.length - 1
        ? { ...content, parts: [...content.parts, { text }] }
        : content,
    ),
  };
}

export async function askWithRepair<Value>(
  options: ChainOptions,
  request: ModelRequest,
  judge: (parts: readonly Part[]) => Judgement<Value>,
): Promise<Settled<Value>> {
  const settle = (model: ModelId, value: Value | undefined): Settled<Value> =>
    value === undefined ? { ok: false, error: 'ai.answer_invalid' } : { ok: true, model, value };
  const first = await runChain(options, request);
  if (!first.ok) return first;
  const { model } = first;
  const judged = judge(first.parts);
  if (judged.problems.length === 0) return settle(model, judged.value);
  const second = await runChain(
    { ...options, models: [model] },
    repairRequest(request, judged.problems),
  );
  const again = second.ok ? judge(second.parts) : undefined;
  if (again?.problems.length === 0) return settle(model, again.value);
  return settle(model, judged.value ?? again?.value);
}
