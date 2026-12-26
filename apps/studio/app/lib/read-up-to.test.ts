import { describe, expect, it } from 'vitest';
import { declaredLength, readTextUpTo } from './read-up-to.ts';

const post = (body: string | null, headers: Record<string, string> = {}) =>
  new Request('https://studio.test/x', { method: 'POST', body, headers });

describe('reading a body up to a size', () => {
  it('reads a body of exactly the limit and gives up on one byte more', async () => {
    const text = '{"a":"é"}';
    const size = new TextEncoder().encode(text).byteLength;

    expect(await readTextUpTo(post(text), size)).toBe(text);
    expect(await readTextUpTo(post(text), size - 1)).toBeUndefined();
  });

  it('gives up on a declared length over the limit without reading the body', async () => {
    const request = post('x', { 'content-length': '5000' });

    expect(await readTextUpTo(request, 100)).toBeUndefined();
    expect(request.bodyUsed).toBe(false);
  });

  it('reads no body as an empty text', async () => {
    expect(await readTextUpTo(new Request('https://studio.test/x', { method: 'POST' }), 10)).toBe(
      '',
    );
  });

  it('takes a missing or broken length as zero', () => {
    expect(declaredLength(post(null))).toBe(0);
    expect(declaredLength(post(null, { 'content-length': '12' }))).toBe(12);
  });
});
