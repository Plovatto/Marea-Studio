import { describe, expect, it } from 'vitest';
import { readFormDataUpTo, readFormUpTo, refuseLargeForm } from './read-form.ts';

const URLENCODED = 'application/x-www-form-urlencoded';

const encoder = new TextEncoder();

const post = (body: BodyInit | null, headers: Record<string, string> = {}) =>
  new Request('https://studio.test/x', {
    method: 'POST',
    body,
    headers: { 'content-type': URLENCODED, ...headers },
  });

const streamed = (parts: string[], headers: Record<string, string> = {}) => {
  const init: RequestInit & { duplex: 'half' } = {
    method: 'POST',
    duplex: 'half',
    headers: { 'content-type': URLENCODED, ...headers },
    body: new ReadableStream<Uint8Array>({
      start(controller) {
        for (const part of parts) controller.enqueue(encoder.encode(part));
        controller.close();
      },
    }),
  };
  return new Request('https://studio.test/x', init);
};

const bytesOf = (text: string) => encoder.encode(text).byteLength;

describe('reading a form body up to a size', () => {
  it('reads every field of a body exactly at the limit and refuses one byte more', async () => {
    const body = 'name=Caf%C3%A9&slug=loja';

    expect(await readFormUpTo(post(body), bytesOf(body))).toEqual({ name: 'Café', slug: 'loja' });
    expect(await readFormUpTo(post(body), bytesOf(body) - 1)).toBeUndefined();
  });

  it('keeps every value of a repeated field when read as form data', async () => {
    const body = 'pick=a&pick=b&name=x';

    const form = await readFormDataUpTo(post(body), bytesOf(body));

    expect(form?.getAll('pick')).toEqual(['a', 'b']);
    expect(await readFormDataUpTo(post(body), bytesOf(body) - 1)).toBeUndefined();
  });

  it('counts bytes, not characters, for multi-byte text', async () => {
    const body = 'é'.repeat(50);

    expect(body).toHaveLength(50);
    expect(await readFormUpTo(post(body), 99)).toBeUndefined();
    expect(await readFormUpTo(post(body), 100)).toEqual({ [body]: '' });
  });

  it('refuses a declared length over the limit without reading the body', async () => {
    const request = post('a=1', { 'content-length': '5000' });

    expect(await readFormUpTo(request, 100)).toBeUndefined();
    expect(request.bodyUsed).toBe(false);
  });

  it('stops a body with no declared length once it passes the limit', async () => {
    const request = streamed(['a=1&', 'b'.repeat(400)]);

    expect(await readFormUpTo(request, 100)).toBeUndefined();
  });

  it('counts the real bytes when the declared length is smaller than the body', async () => {
    const request = post('a=1&'.padEnd(300, '&'), { 'content-length': '4' });

    expect(await readFormUpTo(request, 100)).toBeUndefined();
  });

  it('reads the last value of a repeated field and keeps empty pairs out', async () => {
    expect(await readFormUpTo(post('a=1&&&a=2'), 100)).toEqual({ a: '2' });
  });

  it('reads a request without a body as an empty form', async () => {
    const request = new Request('https://studio.test/x', {
      method: 'POST',
      headers: { 'content-type': URLENCODED },
    });

    expect(await readFormUpTo(request, 10)).toEqual({});
  });

  it('reads a multipart form and keeps the boundary from the request', async () => {
    const body = new FormData();
    body.set('locale', 'pt-BR');
    const request = new Request('https://studio.test/x', { method: 'POST', body });

    expect(await readFormUpTo(request, 1024)).toEqual({ locale: 'pt-BR' });
  });

  it('keeps rejecting a body that is not a form', async () => {
    const request = post('{"a":1}', { 'content-type': 'application/json' });

    await expect(readFormUpTo(request, 100)).rejects.toThrow(TypeError);
  });

  it('keeps rejecting a body that has no content type, as request.formData() does', async () => {
    const init: RequestInit & { duplex: 'half' } = {
      method: 'POST',
      duplex: 'half',
      body: new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(encoder.encode('a=1'));
          controller.close();
        },
      }),
    };
    const request = new Request('https://studio.test/x', init);

    expect(request.headers.get('content-type')).toBeNull();
    await expect(request.clone().formData()).rejects.toThrow(TypeError);
    await expect(readFormUpTo(request, 100)).rejects.toThrow(TypeError);
  });
});

describe('the refusal of a form that is too large', () => {
  it('answers 413 with the stable invalid-request code', () => {
    const { init, data } = refuseLargeForm();

    expect(init?.status).toBe(413);
    expect(data).toEqual({ error: 'request.invalid' });
  });
});
