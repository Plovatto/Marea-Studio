import { describe, expect, it } from 'vitest';
import { kvExhaustionStore, runChain, type ModelRequest, type TaskKind } from '../src/index.ts';
import { createFakeCaller, fail, reply, type FakeScript } from '../src/testing.ts';

const NOW = Date.parse('2026-12-19T15:00:00Z');
const RESET = Date.parse('2026-12-20T08:00:00Z');
const request: ModelRequest = {
  system: 'Edit the page.',
  contents: [{ role: 'user', parts: [{ text: 'Make it blue.' }] }],
  tools: [],
};

function fakeKv(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const writes: { key: string; value: string; expiration: number }[] = [];
  let reads = 0;
  return {
    writes,
    reads: () => reads,
    get(key: string) {
      reads += 1;
      return Promise.resolve(data.get(key) ?? null);
    },
    put(key: string, value: string, options: { expiration: number }) {
      writes.push({ key, value, ...options });
      data.set(key, value);
      return Promise.resolve();
    },
  };
}

function setup(
  script: FakeScript,
  options: { kind?: TaskKind; kv?: ReturnType<typeof fakeKv> } = {},
) {
  const kv = options.kv ?? fakeKv();
  const fake = createFakeCaller(script);
  const store = kvExhaustionStore(kv, new Map());
  const run = (signal?: AbortSignal) =>
    runChain(
      { kind: options.kind ?? 'standard', call: fake.call, store, now: () => NOW, signal },
      request,
    );
  return { kv, fake, store, run };
}

describe('model chain', () => {
  it('answers with the first model when it works', async () => {
    const { fake, run } = setup({ 'gemini-3.8-flash': [reply('ok')] });

    await expect(run()).resolves.toEqual({
      ok: true,
      model: 'gemini-3.8-flash',
      parts: [{ text: 'ok' }],
    });
    expect(fake.calls).toEqual(['gemini-3.8-flash']);
  });

  it('fails over down the whole chain on daily quota, rate limit, outage and timeout', async () => {
    const { fake, run } = setup({
      'gemini-3.8-flash': [fail('quota_daily')],
      'gemini-3.5-flash-lite': [fail('rate')],
      'gemini-3.6-flash': [fail('unavailable')],
      'gemini-3.1-flash-lite': [reply('last')],
    });

    await expect(run()).resolves.toMatchObject({ ok: true, model: 'gemini-3.1-flash-lite' });
    expect(fake.calls).toEqual([
      'gemini-3.8-flash',
      'gemini-3.5-flash-lite',
      'gemini-3.6-flash',
      'gemini-3.1-flash-lite',
    ]);
  });

  it('treats a model that does not answer in time as unavailable', async () => {
    const fake = createFakeCaller({
      'gemini-3.8-flash': ['hang'],
      'gemini-3.6-flash': [reply('ok')],
    });
    const store = kvExhaustionStore(fakeKv(), new Map());

    const result = await runChain(
      { kind: 'heavy', call: fake.call, store, now: () => NOW, attemptTimeoutMs: 5 },
      request,
    );

    expect(result).toMatchObject({ ok: true, model: 'gemini-3.6-flash' });
  });

  it('treats a caller that throws as unavailable', async () => {
    const { run } = setup({
      'gemini-3.8-flash': ['throw'],
      'gemini-3.5-flash-lite': [reply('ok')],
    });

    await expect(run()).resolves.toMatchObject({ ok: true, model: 'gemini-3.5-flash-lite' });
  });

  it('marks a model exhausted until the daily reset and skips it afterwards', async () => {
    const kv = fakeKv();
    const first = setup(
      { 'gemini-3.8-flash': [fail('quota_daily')], 'gemini-3.5-flash-lite': [reply('a')] },
      { kv },
    );
    await first.run();
    const second = setup({ 'gemini-3.5-flash-lite': [reply('b')] }, { kv });

    await expect(second.run()).resolves.toMatchObject({ ok: true, model: 'gemini-3.5-flash-lite' });
    expect(second.fake.calls).toEqual(['gemini-3.5-flash-lite']);
    expect(kv.writes).toEqual([
      {
        key: 'ai:exhausted:gemini-3.8-flash',
        value: String(RESET),
        expiration: RESET / 1000,
      },
    ]);
  });

  it('honors a marker left by another isolate', async () => {
    const kv = fakeKv({ 'ai:exhausted:gemini-3.8-flash': String(RESET) });
    const { fake, run } = setup({ 'gemini-3.5-flash-lite': [reply('ok')] }, { kv });

    await run();

    expect(fake.calls).toEqual(['gemini-3.5-flash-lite']);
  });

  it.each([String(NOW), String(NOW - 1), 'soon', ''])(
    'ignores an expired or malformed marker %j',
    async (value) => {
      const kv = fakeKv({ 'ai:exhausted:gemini-3.8-flash': value });
      const { fake, run } = setup({ 'gemini-3.8-flash': [reply('ok')] }, { kv });

      await run();

      expect(fake.calls).toEqual(['gemini-3.8-flash']);
    },
  );

  it('does not mark a model on a rate limit, an outage or a timeout', async () => {
    const { kv, run } = setup({
      'gemini-3.8-flash': [fail('rate')],
      'gemini-3.5-flash-lite': [fail('unavailable')],
      'gemini-3.6-flash': ['throw'],
      'gemini-3.1-flash-lite': [reply('ok')],
    });

    await run();

    expect(kv.writes).toEqual([]);
  });

  it('answers ai.exhausted when every model is out of daily quota', async () => {
    const { fake, run } = setup(
      {
        'gemini-3.8-flash': [fail('quota_daily')],
        'gemini-3.6-flash': [fail('quota_daily')],
      },
      { kind: 'heavy' },
    );

    await expect(run()).resolves.toEqual({ ok: false, error: 'ai.exhausted' });
    expect(fake.calls).toEqual(['gemini-3.8-flash', 'gemini-3.6-flash']);
  });

  it('answers ai.exhausted without calling any model when all are marked', async () => {
    const kv = fakeKv({
      'ai:exhausted:gemini-3.8-flash': String(RESET),
      'ai:exhausted:gemini-3.6-flash': String(RESET),
    });
    const { fake, run } = setup({}, { kind: 'heavy', kv });

    await expect(run()).resolves.toEqual({ ok: false, error: 'ai.exhausted' });
    expect(fake.calls).toEqual([]);
  });

  it('answers ai.unavailable when any model failed for a passing reason', async () => {
    const { run } = setup(
      { 'gemini-3.8-flash': [fail('quota_daily')], 'gemini-3.6-flash': [fail('rate')] },
      { kind: 'heavy' },
    );

    await expect(run()).resolves.toEqual({ ok: false, error: 'ai.unavailable' });
  });

  it('never runs a heavy task on a light model', async () => {
    const { fake, run } = setup(
      { 'gemini-3.8-flash': [fail('unavailable')], 'gemini-3.6-flash': [fail('unavailable')] },
      { kind: 'heavy' },
    );

    await run();

    expect(fake.calls).toEqual(['gemini-3.8-flash', 'gemini-3.6-flash']);
  });

  it('starts light tasks on a light model', async () => {
    const { fake, run } = setup({ 'gemini-3.5-flash-lite': [reply('ok')] }, { kind: 'light' });

    await run();

    expect(fake.calls).toEqual(['gemini-3.5-flash-lite']);
  });

  it.each([
    ['key_rejected', 'ai.key_rejected'],
    ['blocked', 'ai.blocked'],
    ['bad_request', 'error.unexpected'],
  ] as const)('stops the chain on %s with %s', async (kind, error) => {
    const { fake, kv, run } = setup({ 'gemini-3.8-flash': [fail(kind)] });

    await expect(run()).resolves.toEqual({ ok: false, error });
    expect(fake.calls).toEqual(['gemini-3.8-flash']);
    expect(kv.writes).toEqual([]);
  });

  it('stops without failing over when the request is cancelled', async () => {
    const controller = new AbortController();
    const fake = createFakeCaller({ 'gemini-3.8-flash': ['hang'] });
    const store = kvExhaustionStore(fakeKv(), new Map());
    const running = runChain(
      { kind: 'standard', call: fake.call, store, now: () => NOW, signal: controller.signal },
      request,
    );

    controller.abort(new Error('cancelled'));

    await expect(running).rejects.toThrow('cancelled');
    expect(fake.calls).toEqual(['gemini-3.8-flash']);
  });

  it('does not start when the request is already cancelled', async () => {
    const { fake, run } = setup({});

    await expect(run(AbortSignal.abort(new Error('cancelled')))).rejects.toThrow('cancelled');
    expect(fake.calls).toEqual([]);
  });
});

describe('exhaustion marker store', () => {
  it('writes each marker once per isolate', async () => {
    const kv = fakeKv();
    const store = kvExhaustionStore(kv, new Map());

    await store.markExhausted('gemini-3.8-flash', RESET, NOW);
    await store.markExhausted('gemini-3.8-flash', RESET, NOW);

    expect(kv.writes).toHaveLength(1);
  });

  it('reads a known marker from memory', async () => {
    const kv = fakeKv({ 'ai:exhausted:gemini-3.8-flash': String(RESET) });
    const store = kvExhaustionStore(kv, new Map());

    await store.isExhausted('gemini-3.8-flash', NOW);
    await store.isExhausted('gemini-3.8-flash', NOW);

    expect(kv.reads()).toBe(1);
  });

  it('keeps a marker shorter than the KV minimum lifetime in memory only', async () => {
    const kv = fakeKv();
    const store = kvExhaustionStore(kv, new Map());

    await store.markExhausted('gemini-3.8-flash', NOW + 59_999, NOW);

    expect(kv.writes).toEqual([]);
    await expect(store.isExhausted('gemini-3.8-flash', NOW)).resolves.toBe(true);
    await expect(store.isExhausted('gemini-3.8-flash', NOW + 59_999)).resolves.toBe(false);
  });

  it('writes a marker of exactly the KV minimum lifetime', async () => {
    const kv = fakeKv();
    const store = kvExhaustionStore(kv, new Map());

    await store.markExhausted('gemini-3.8-flash', NOW + 60_000, NOW);

    expect(kv.writes).toHaveLength(1);
  });

  it('keeps the marker in memory when the KV write fails', async () => {
    const kv = fakeKv();
    kv.put = () => Promise.reject(new Error('KV write limit'));
    const store = kvExhaustionStore(kv, new Map());

    await store.markExhausted('gemini-3.8-flash', RESET, NOW);

    await expect(store.isExhausted('gemini-3.8-flash', NOW)).resolves.toBe(true);
  });

  it('treats a failed KV read as not exhausted instead of throwing', async () => {
    const kv = fakeKv();
    kv.get = () => Promise.reject(new Error('KV read limit'));
    const { run } = setup({ 'gemini-3.8-flash': [reply('ok')] }, { kv });

    const result = await run();

    expect(result.ok).toBe(true);
  });
});
