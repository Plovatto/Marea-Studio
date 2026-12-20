import { describe, expect, it, vi } from 'vitest';
import { checkGeminiKey, keyTail } from '../src/index.ts';

const KEY = `AIza${'a'.repeat(31)}a9F2`;

const answering = (response: () => Response) =>
  vi.fn<typeof fetch>(() => Promise.resolve(response()));

const reply = (status: number, body: unknown) => () => Response.json(body, { status });

const ok = reply(200, { candidates: [{ content: { parts: [{ text: 'ok' }] } }] });

describe('checking a Gemini key', () => {
  it('accepts a key the model answers to, and sends it only in the header', async () => {
    const fetcher = answering(ok);
    expect(await checkGeminiKey(KEY, fetcher)).toBe('ok');
    expect(fetcher).toHaveBeenCalledTimes(1);
    const sent = new Request(...(fetcher.mock.calls[0] ?? ['https://invalid.test']));
    expect(sent.url).not.toContain(KEY);
    expect(sent.headers.get('x-goog-api-key')).toBe(KEY);
  });

  it('rejects a malformed key without calling Google', async () => {
    const fetcher = answering(ok);
    for (const bad of ['', 'AIza', 'sk-123', ` ${KEY}`, `${KEY}!`, KEY.toLowerCase()]) {
      expect(await checkGeminiKey(bad, fetcher)).toBe('rejected');
    }
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('rejects a key Google refuses', async () => {
    const invalid = reply(400, {
      error: { code: 400, details: [{ reason: 'API_KEY_INVALID' }] },
    });
    for (const response of [invalid, reply(403, { error: { code: 403 } })]) {
      expect(await checkGeminiKey(KEY, answering(response))).toBe('rejected');
    }
  });

  it('does not call a key bad when Google is limited, down or unreachable', async () => {
    for (const response of [reply(429, {}), reply(500, {}), reply(400, { error: { code: 400 } })]) {
      expect(await checkGeminiKey(KEY, answering(response))).toBe('unavailable');
    }
    const broken = vi.fn<typeof fetch>(() => Promise.reject(new Error('offline')));
    expect(await checkGeminiKey(KEY, broken)).toBe('unavailable');
  });

  it('keeps only the last 4 characters as the tail', () => {
    expect(keyTail(KEY)).toBe('a9F2');
  });
});
