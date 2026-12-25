import type { ErrorCode } from '@marea/i18n';

export const refuse = (status: number, error: ErrorCode) =>
  Response.json({ error }, { status, headers: { 'cache-control': 'no-store' } });

export const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

async function readUpTo(body: ReadableStream<Uint8Array>, maxBytes: number) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    size += part.value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return undefined;
    }
    text += decoder.decode(part.value, { stream: true });
  }
  return text + decoder.decode();
}

export async function readBody(request: Request, maxBytes: number): Promise<unknown> {
  const declared = Number(request.headers.get('content-length') ?? '0');
  if (declared > maxBytes) return 'too_large';
  if (!request.body) return null;
  const text = await readUpTo(request.body, maxBytes);
  return text === undefined ? 'too_large' : parseJson(text);
}
