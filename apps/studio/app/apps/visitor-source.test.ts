import { describe, expect, it, vi } from 'vitest';
import { readBody } from './public-response.server.ts';
import { sha256Hex } from '@marea/worker-kit';
import { ipOf, networkOf, sourceKeyOf, sourceOf } from './visitor-source.server.ts';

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

describe('the key that a limit stores', () => {
  const keyOf = (ip?: string) =>
    sourceKeyOf(
      new Request(URL_OF, ip === undefined ? {} : { headers: { 'cf-connecting-ip': ip } }),
    );

  it('is the digest of the source, so the address is never kept', async () => {
    expect(await keyOf('203.0.113.9')).toBe(await sha256Hex('203.0.113.9'));
    expect(await keyOf()).toBe(await sha256Hex('unknown'));
    expect(await keyOf('203.0.113.9')).toMatch(/^[0-9a-f]{64}$/u);
  });

  it('is the same for one IPv6 network and differs between two networks', async () => {
    expect(await keyOf('2001:db8:1:2::1')).toBe(await keyOf('2001:db8:1:2:ffff::9'));
    expect(await keyOf('2001:db8:1:2::1')).not.toBe(await keyOf('2001:db8:1:3::1'));
    expect(await keyOf('2001:db8:1:2::1')).toBe(await sha256Hex('2001:db8:1:2::/64'));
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

const joined = (...groups: string[]) => groups.join(':');

describe('networkOf', () => {
  it('takes the first 48 bits of an IPv6 address and leaves IPv4 as it is', () => {
    expect(networkOf('2001:db8:5:1::7')).toBe('2001:db8:5::/48');
    expect(networkOf(joined('2001', 'DB8', '0005', 'ffff', '1', '2', '3', '4'))).toBe(
      '2001:db8:5::/48',
    );
    expect(networkOf('2001:db8::1')).toBe('2001:db8:0::/48');
    expect(networkOf('198.51.100.7')).toBe('198.51.100.7');
    const mapped = ['', '', 'ffff', ['198', '51', '100', '7'].join('.')].join(':');
    expect(networkOf(mapped)).toBe(mapped);
  });
});
