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
import { ATTEMPT_TIMEOUT_MS, thinkingFor, type ModelId } from './models.ts';
import { GENERATION_PROFILES } from './profiles.ts';

const GEMINI_HOST = 'generativelanguage.googleapis.com';
const BLOCK_REASONS = new Set(['SAFETY', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII', 'RECITATION']);

const CUT_REASONS = new Set([
  'MAX_TOKENS',
  'MALFORMED_FUNCTION_CALL',
  'MALFORMED_RESPONSE',
  'UNEXPECTED_TOOL_CALL',
  'TOO_MANY_TOOL_CALLS',
]);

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

const usageSchema = z.object({
  usageMetadata: z
    .object({
      promptTokenCount: z.number().optional(),
      candidatesTokenCount: z.number().optional(),
      cachedContentTokenCount: z.number().optional(),
      thoughtsTokenCount: z.number().optional(),
    })
    .optional(),
});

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

function logUsage(model: ModelId, request: ModelRequest, body: unknown) {
  const usage = usageSchema.safeParse(body).data?.usageMetadata;
  if (usage === undefined) return;
  const {
    promptTokenCount = 0,
    candidatesTokenCount = 0,
    cachedContentTokenCount = 0,
    thoughtsTokenCount = 0,
  } = usage;
  console.info(
    `gemini usage model=${model} task=${request.task ?? 'none'} tools=${String(request.tools.length)} prompt=${String(promptTokenCount)} cached=${String(cachedContentTokenCount)} output=${String(candidatesTokenCount)} thoughts=${String(thoughtsTokenCount)}`,
  );
}

function readAnswer(body: unknown): ModelAnswer {
  const answer = answerSchema.safeParse(body);
  if (!answer.success) return failure('unavailable');
  const candidate = answer.data.candidates[0];
  const finish = candidate?.finishReason ?? '';
  if (answer.data.promptFeedback?.blockReason !== undefined || BLOCK_REASONS.has(finish)) {
    return failure('blocked');
  }
  if (CUT_REASONS.has(finish)) return failure('unavailable');
  const parts = (candidate?.content?.parts ?? []).flatMap((part) => {
    const parsed = partSchema.safeParse(part);
    return parsed.success ? [parsed.data] : [];
  });
  return parts.length > 0 ? { ok: true, parts } : failure('unavailable');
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

function formatOf({ json, schema, relaxed }: ModelRequest) {
  if (schema !== undefined && relaxed !== true) {
    return { responseFormat: { text: { mimeType: 'APPLICATION_JSON', schema } } };
  }
  return json === true ? { responseMimeType: 'application/json' } : {};
}

const profileOf = ({ task, relaxed }: ModelRequest) =>
  task === undefined || relaxed === true ? undefined : GENERATION_PROFILES[task];

function generationConfigOf(model: ModelId, request: ModelRequest) {
  const profile = profileOf(request);
  return {
    ...(profile && {
      thinkingConfig: { thinkingLevel: thinkingFor(model, profile.thinking) },
      maxOutputTokens: profile.maxOutputTokens,
      ...(profile.seed !== undefined && { seed: profile.seed }),
    }),
    ...formatOf(request),
  };
}

function toolConfigOf(request: ModelRequest) {
  const mode = profileOf(request)?.toolMode;
  if (mode === undefined || request.tools.length === 0) return undefined;
  const allowedFunctionNames = request.tools.map((tool) => tool.name);
  return { functionCallingConfig: mode === 'ANY' ? { mode, allowedFunctionNames } : { mode } };
}

function toBody(model: ModelId, request: ModelRequest) {
  const generationConfig = generationConfigOf(model, request);
  const toolConfig = toolConfigOf(request);
  return {
    systemInstruction: { parts: [{ text: request.system }] },
    contents: request.contents,
    ...(request.tools.length > 0 && { tools: [{ functionDeclarations: request.tools }] }),
    ...(toolConfig && { toolConfig }),
    ...(Object.keys(generationConfig).length > 0 && { generationConfig }),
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
        body: JSON.stringify(toBody(model, request)),
        signal,
      });
    } catch {
      return failure('unavailable');
    }
    const body: unknown = await response.json().catch(() => null);
    if (!response.ok) return failure(classify(response.status, body));
    logUsage(model, request, body);
    return readAnswer(body);
  };
}
