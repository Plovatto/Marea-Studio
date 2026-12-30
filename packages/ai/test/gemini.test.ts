import { describe, expect, it, vi } from 'vitest';
import { createGeminiCaller, type ModelRequest } from '../src/index.ts';

const request: ModelRequest = {
  system: 'Edit the page.',
  contents: [{ role: 'user', parts: [{ text: 'Make it blue.' }] }],
  tools: [
    {
      name: 'set_theme',
      description: 'Change the colors.',
      parametersJsonSchema: { type: 'object' },
    },
  ],
};

function answering(response: () => Response) {
  const fetcher = vi.fn<typeof fetch>(() => Promise.resolve(response()));
  const call = createGeminiCaller({ apiKey: 'test-key', fetcher });
  return { fetcher, ask: () => call('gemini-3.8-flash', request, new AbortController().signal) };
}

const json = (status: number, body: unknown) => () => Response.json(body, { status });

const quotaError = (quotaId: string) =>
  json(429, {
    error: {
      code: 429,
      status: 'RESOURCE_EXHAUSTED',
      details: [
        {
          '@type': 'type.googleapis.com/google.rpc.QuotaFailure',
          violations: [{ quotaId }],
        },
        { '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '37s' },
      ],
    },
  });

describe('gemini caller', () => {
  it('posts the request to the model with the key in a header', async () => {
    const { fetcher, ask } = answering(json(200, { candidates: [] }));

    await ask();

    const [url, init] = fetcher.mock.calls[0] ?? [];
    expect(url).toEqual(
      new URL(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent',
      ),
    );
    expect(init?.method).toBe('POST');
    expect(new Headers(init?.headers).get('x-goog-api-key')).toBe('test-key');
    expect(init?.body).toBe(
      JSON.stringify({
        systemInstruction: { parts: [{ text: 'Edit the page.' }] },
        contents: request.contents,
        tools: [{ functionDeclarations: request.tools }],
      }),
    );
  });

  it('leaves tools out when the request has none', async () => {
    const { fetcher } = answering(json(200, { candidates: [] }));
    const call = createGeminiCaller({ apiKey: 'k', fetcher });

    await call('gemini-3.8-flash', { ...request, tools: [] }, new AbortController().signal);

    expect(fetcher.mock.calls[0]?.[1]?.body).toBe(
      JSON.stringify({
        systemInstruction: { parts: [{ text: 'Edit the page.' }] },
        contents: request.contents,
      }),
    );
  });

  it('asks for a JSON answer only when the request says so', async () => {
    const { fetcher } = answering(json(200, { candidates: [] }));
    const call = createGeminiCaller({ apiKey: 'k', fetcher });

    await call(
      'gemini-3.8-flash',
      { ...request, tools: [], json: true },
      new AbortController().signal,
    );

    expect(fetcher.mock.calls[0]?.[1]?.body).toBe(
      JSON.stringify({
        systemInstruction: { parts: [{ text: 'Edit the page.' }] },
        contents: request.contents,
        generationConfig: { responseMimeType: 'application/json' },
      }),
    );
  });

  it('returns text and function calls, dropping unknown parts', async () => {
    const { ask } = answering(
      json(200, {
        candidates: [
          {
            finishReason: 'STOP',
            content: {
              role: 'model',
              parts: [
                { text: 'Thinking about colors.', thought: true },
                { text: 'Done.' },
                {
                  functionCall: { name: 'set_theme', args: { accent: '#0a7' } },
                  thoughtSignature: 'c2ln',
                },
                { functionCall: { name: 'add_section' } },
                { inlineData: { mimeType: 'image/png', data: 'AA==' } },
              ],
            },
          },
        ],
        promptFeedback: { safetyRatings: [] },
      }),
    );

    await expect(ask()).resolves.toEqual({
      ok: true,
      parts: [
        { text: 'Done.' },
        {
          functionCall: { name: 'set_theme', args: { accent: '#0a7' } },
          thoughtSignature: 'c2ln',
        },
        { functionCall: { name: 'add_section', args: {} } },
      ],
    });
  });

  it('logs only the token counts of an answer', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const { ask } = answering(
      json(200, {
        candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'Done.' }] } }],
        usageMetadata: {
          promptTokenCount: 17_300,
          candidatesTokenCount: 42,
          thoughtsTokenCount: 310,
        },
      }),
    );

    await ask();

    expect(info).toHaveBeenCalledWith(
      'gemini usage model=gemini-3.8-flash task=none tools=1 prompt=17300 cached=0 output=42 thoughts=310',
    );
    info.mockRestore();
  });

  it('still returns the parts when the token counts are malformed', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const { ask } = answering(
      json(200, {
        candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'Done.' }] } }],
        usageMetadata: null,
      }),
    );

    await expect(ask()).resolves.toEqual({ ok: true, parts: [{ text: 'Done.' }] });
    expect(info).not.toHaveBeenCalled();
    info.mockRestore();
  });

  it('logs nothing when the answer carries no token counts', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const { ask } = answering(json(200, { candidates: [] }));

    await ask();

    expect(info).not.toHaveBeenCalled();
    info.mockRestore();
  });

  it.each([
    [
      'a daily quota',
      quotaError('GenerateRequestsPerDayPerProjectPerModel-FreeTier'),
      'quota_daily',
    ],
    [
      'a per-minute quota',
      quotaError('GenerateRequestsPerMinutePerProjectPerModel-FreeTier'),
      'rate',
    ],
    ['a 429 without details', json(429, { error: { code: 429 } }), 'rate'],
    ['a 429 without a body', () => new Response('busy', { status: 429 }), 'rate'],
    ['a retired model', json(404, { error: { code: 404 } }), 'unavailable'],
    ['a request timeout', json(408, {}), 'unavailable'],
    ['a server error', json(500, {}), 'unavailable'],
    ['an overloaded model', json(503, {}), 'unavailable'],
    ['a gateway timeout', json(504, {}), 'unavailable'],
    ['a refused key', json(403, { error: { code: 403 } }), 'key_rejected'],
    ['a missing key', json(401, { error: { code: 401 } }), 'key_rejected'],
    [
      'an invalid key',
      json(400, {
        error: {
          code: 400,
          details: [
            { '@type': 'type.googleapis.com/google.rpc.ErrorInfo', reason: 'API_KEY_INVALID' },
          ],
        },
      }),
      'key_rejected',
    ],
    ['a bad request', json(400, { error: { code: 400 } }), 'bad_request'],
    ['a blocked prompt', json(200, { promptFeedback: { blockReason: 'SAFETY' } }), 'blocked'],
    [
      'a blocked answer',
      json(200, { candidates: [{ finishReason: 'PROHIBITED_CONTENT' }] }),
      'blocked',
    ],
    ['an empty answer', json(200, { candidates: [{ finishReason: 'MAX_TOKENS' }] }), 'unavailable'],
    [
      'an answer cut at the token limit',
      json(200, {
        candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: 'Half' }] } }],
      }),
      'unavailable',
    ],
    [
      'an answer blocked halfway',
      json(200, {
        candidates: [{ finishReason: 'SAFETY', content: { parts: [{ text: 'Half' }] } }],
      }),
      'blocked',
    ],
    ['a body that is not JSON', () => new Response('<html>', { status: 200 }), 'unavailable'],
    ['an answer of the wrong shape', json(200, { candidates: 'none' }), 'unavailable'],
  ] as const)('maps %s to %s', async (_name, response, kind) => {
    const { ask } = answering(response);

    await expect(ask()).resolves.toEqual({ ok: false, failure: { kind } });
  });

  it('maps a network failure to unavailable', async () => {
    const fetcher = vi.fn(() => Promise.reject(new TypeError('network down')));
    const call = createGeminiCaller({ apiKey: 'k', fetcher });

    await expect(call('gemini-3.8-flash', request, new AbortController().signal)).resolves.toEqual({
      ok: false,
      failure: { kind: 'unavailable' },
    });
  });

  it('passes the attempt signal to the request', async () => {
    const controller = new AbortController();
    const fetcher = vi.fn<typeof fetch>(() => {
      controller.abort();
      return Promise.resolve(Response.json({}));
    });
    const call = createGeminiCaller({ apiKey: 'k', fetcher });

    await call('gemini-3.8-flash', request, controller.signal);

    expect(fetcher.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
  });
});
