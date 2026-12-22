import { describe, expect, it, vi } from 'vitest';
import { asaasKeySchema, asaasKeyTail, checkAsaasKey } from '../src/index.ts';

const KEY = `key_${'a'.repeat(30)}Z9x2`;

const answering = (response: Response | Error) =>
  vi.fn<typeof fetch>(() =>
    response instanceof Error ? Promise.reject(response) : Promise.resolve(response),
  );

describe('Asaas key format', () => {
  it('accepts printable keys of 20 to 200 characters and rejects the rest', () => {
    expect(asaasKeySchema.safeParse(KEY).success).toBe(true);
    for (const bad of ['', 'short', 'a'.repeat(201), `${KEY} `, `${KEY}\n`, `${KEY}é`]) {
      expect(asaasKeySchema.safeParse(bad).success).toBe(false);
    }
  });

  it('keeps only the last 4 characters', () => {
    expect(asaasKeyTail(KEY)).toBe('Z9x2');
  });
});

describe('checkAsaasKey', () => {
  it('asks the balance on the host of the chosen environment with the key in the header', async () => {
    for (const [environment, host] of [
      ['sandbox', 'api-sandbox.asaas.com'],
      ['production', 'api.asaas.com'],
    ] as const) {
      const fetcher = answering(Response.json({ balance: 10 }));
      expect(await checkAsaasKey(KEY, environment, fetcher)).toBe('ok');
      const [target, init] = fetcher.mock.calls[0] ?? [];
      expect(target).toEqual(new URL(`https://${host}/v3/finance/balance`));
      expect(new Headers(init?.headers).get('access_token')).toBe(KEY);
      expect(init?.method).toBe('GET');
    }
  });

  it('rejects a malformed key without any call', async () => {
    const fetcher = answering(Response.json({ balance: 1 }));
    expect(await checkAsaasKey('short', 'sandbox', fetcher)).toBe('rejected');
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('tells a refused key from an unavailable service', async () => {
    const cases: [Response | Error, string][] = [
      [Response.json({}, { status: 401 }), 'rejected'],
      [Response.json({}, { status: 403 }), 'rejected'],
      [Response.json({}, { status: 429 }), 'unavailable'],
      [Response.json({}, { status: 500 }), 'unavailable'],
      [Response.json({}, { status: 302 }), 'unavailable'],
      [Response.json({ balance: 'x' }), 'unavailable'],
      [new Response('not json'), 'unavailable'],
      [new Error('network down'), 'unavailable'],
    ];
    for (const [response, expected] of cases) {
      expect(await checkAsaasKey(KEY, 'sandbox', answering(response))).toBe(expected);
    }
  });
});
