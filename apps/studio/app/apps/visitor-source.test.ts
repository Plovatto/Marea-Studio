import { describe, expect, it, vi } from 'vitest';
import { readBody } from './public-response.server.ts';
import { ipOf, sourceOf } from './visitor-source.server.ts';

const URL_OF = 'https://studio.test/api/contato/enviar';

function streamed(chunk: Uint8Array<ArrayBuffer>, times: number) {
  const pulled = vi.fn();
  let left = times;
  const body = new ReadableStream<Uint8Array<ArrayBuffer>>(
    {
      pull(controller) {
        pulled();
        if (left === 0) controller.close();
        else controller.enqueue(chunk);
        left -= 1;
      },
    },
    { highWaterMark: 0 },
  );
  const init: RequestInit & { duplex: 'half' } = { method: 'POST', body, duplex: 'half' };
  return { request: new Request(URL_OF, init), pulled };
}

const bytes = (text: string) => new TextEncoder().encode(text);

describe('the source that a limit counts', () => {
  it.each([
    ['203.0.113.9', '203.0.113.9'],
    ['unknown', 'unknown'],
    ['2001:db8::203.0.113.9', '2001:db8::203.0.113.9'],
    ['2001:db8:1:2:3:4:5:6', '2001:db8:1:2::/64'],
    ['2001:db8:1:2::6', '2001:db8:1:2::/64'],
    ['2001:db8:0001:0002::6', '2001:db8:1:2::/64'],
    ['2001:db8:0:ABCD::6', '2001:db8:0:abcd::/64'],
    ['2001:db8:1::4:5:6:7', '2001:db8:1:0::/64'],
    ['2001:db8::1', '2001:db8:0:0::/64'],
    ['2001:db8:0:0:1::', '2001:db8:0:0::/64'],
  ])('takes %s as %s', (ip, source) => {
    expect(sourceOf(ip)).toBe(source);
  });

  it('takes the addresses that start with the gap as one network', () => {
    expect(sourceOf('::1')).toBe(sourceOf('::'));
  });

  it('reads only the address the network sets, never a header a client can choose', () => {
    const headers = { 'x-forwarded-for': '198.51.100.1', 'x-real-ip': '198.51.100.2' };

    expect(ipOf(new Request(URL_OF, { headers }))).toBe('unknown');
    expect(
      ipOf(new Request(URL_OF, { headers: { ...headers, 'cf-connecting-ip': '203.0.113.9' } })),
    ).toBe('203.0.113.9');
  });
});

describe('reading the body of a visitor', () => {
  it('stops reading a body without a declared length once it passes the limit', async () => {
    const { request, pulled } = streamed(bytes('x'.repeat(1000)), 1000);

    expect(await readBody(request, 4096)).toBe('too_large');
    expect(pulled.mock.calls.length).toBeLessThan(10);
  });

  it('accepts a body of exactly the limit and refuses one byte more', async () => {
    const exact = JSON.stringify({ a: 'é' });
    const size = bytes(exact).byteLength;

    expect(await readBody(streamed(bytes(exact), 1).request, size)).toEqual({ a: 'é' });
    expect(await readBody(streamed(bytes(exact), 1).request, size - 1)).toBe('too_large');
  });

  it('joins a character split between two parts', async () => {
    const [first, second] = [bytes('"é"').slice(0, 2), bytes('"é"').slice(2)];
    const parts = [first, second];
    const body = new ReadableStream<Uint8Array<ArrayBuffer>>({
      pull(controller) {
        const part = parts.shift();
        if (part) controller.enqueue(part);
        else controller.close();
      },
    });
    const init: RequestInit & { duplex: 'half' } = { method: 'POST', body, duplex: 'half' };

    expect(await readBody(new Request(URL_OF, init), 100)).toBe('é');
  });

  it('reads no body and broken text as nothing', async () => {
    expect(await readBody(new Request(URL_OF, { method: 'POST' }), 100)).toBeNull();
    expect(await readBody(new Request(URL_OF, { method: 'POST', body: '{"a":' }), 100)).toBeNull();
  });
});
