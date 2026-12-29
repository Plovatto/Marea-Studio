import { declaredLength, readTextUpTo } from '../lib/read-up-to.ts';
import { parseJson } from '../lib/responses.server.ts';

export async function readBody(request: Request, maxBytes: number): Promise<unknown> {
  if (!request.body && declaredLength(request) <= maxBytes) return null;
  const text = await readTextUpTo(request, maxBytes);
  return text === undefined ? 'too_large' : (parseJson(text) ?? null);
}
