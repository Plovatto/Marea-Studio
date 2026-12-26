export const declaredLength = (request: Request) =>
  Number(request.headers.get('content-length') ?? '0');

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

export async function readTextUpTo(request: Request, maxBytes: number) {
  if (declaredLength(request) > maxBytes) return undefined;
  return request.body ? readUpTo(request.body, maxBytes) : '';
}
