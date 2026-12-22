import { createHttpClient } from '@marea/http';
import { z } from 'zod';
import {
  failure,
  type FailureKind,
  type ModelAnswer,
  type ModelCaller,
  type ModelRequest,
  type Part,
} from './model.ts';
import { ATTEMPT_TIMEOUT_MS } from './models.ts';

const GEMINI_HOST = 'generativelanguage.googleapis.com';
const BLOCK_REASONS = new Set(['SAFETY', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII', 'RECITATION']);

const partSchema = z.union([
  z
    .object({ text: z.string(), thought: z.literal(false).optional() })
    .transform(({ text }): Part => ({ text })),
  z
    .object({
      functionCall: z.object({
        name: z.string(),
        args: z.record(z.string(), z.unknown()).default({}),
      }),
      thoughtSignature: z.string().optional(),
    })
    .transform(({ functionCall, thoughtSignature }): Part =>
      thoughtSignature === undefined ? { functionCall } : { functionCall, thoughtSignature },
    ),
]);

const answerSchema = z.object({
  promptFeedback: z.object({ blockReason: z.string().optional() }).optional(),
  candidates: z
    .array(
      z.object({
        finishReason: z.string().optional(),
        content: z.object({ parts: z.array(z.unknown()).default([]) }).optional(),
      }),
    )
    .default([]),
});

const errorSchema = z.object({
  error: z.object({
    details: z
      .array(
        z.object({
          reason: z.string().optional(),
          violations: z.array(z.object({ quotaId: z.string().optional() })).optional(),
        }),
      )
      .default([]),
  }),
});

function readAnswer(body: unknown): ModelAnswer {
  const answer = answerSchema.safeParse(body);
  if (!answer.success) return failure('unavailable');
  const candidate = answer.data.candidates[0];
  const parts = (candidate?.content?.parts ?? []).flatMap((part) => {
    const parsed = partSchema.safeParse(part);
    return parsed.success ? [parsed.data] : [];
  });
  if (parts.length > 0) return { ok: true, parts };
  const blocked =
    answer.data.promptFeedback?.blockReason !== undefined ||
    BLOCK_REASONS.has(candidate?.finishReason ?? '');
  return failure(blocked ? 'blocked' : 'unavailable');
}

function classify(status: number, body: unknown): FailureKind {
  const details = errorSchema.safeParse(body).data?.error.details ?? [];
  if (status === 429) {
    const daily = details.some((detail) =>
      detail.violations?.some((violation) => violation.quotaId?.includes('PerDay')),
    );
    return daily ? 'quota_daily' : 'rate';
  }
  if (status === 401 || status === 403) return 'key_rejected';
  if (status === 400) {
    return details.some((detail) => detail.reason === 'API_KEY_INVALID')
      ? 'key_rejected'
      : 'bad_request';
  }
  return 'unavailable';
}

function toBody(request: ModelRequest) {
  return {
    systemInstruction: { parts: [{ text: request.system }] },
    contents: request.contents,
    ...(request.tools.length > 0 && { tools: [{ functionDeclarations: request.tools }] }),
    ...(request.json === true && { generationConfig: { responseMimeType: 'application/json' } }),
  };
}

export function createGeminiCaller(options: {
  apiKey: string;
  fetcher?: typeof fetch;
}): ModelCaller {
  const http = createHttpClient(
    [GEMINI_HOST],
    options.fetcher,
    Math.max(...Object.values(ATTEMPT_TIMEOUT_MS)),
  );
  return async (model, request, signal) => {
    let response: Response;
    try {
      response = await http(`https://${GEMINI_HOST}/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'x-goog-api-key': options.apiKey, 'content-type': 'application/json' },
        body: JSON.stringify(toBody(request)),
        signal,
      });
    } catch {
      return failure('unavailable');
    }
    const body: unknown = await response.json().catch(() => null);
    return response.ok ? readAnswer(body) : failure(classify(response.status, body));
  };
}
