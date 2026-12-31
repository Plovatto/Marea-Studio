import { failure } from '@marea/worker-kit';
import { readTextUpTo } from './read-up-to.ts';

export async function readFormDataUpTo(request: Request, maxBytes: number) {
  const text = await readTextUpTo(request, maxBytes);
  if (text === undefined) return undefined;
  return new Response(text, {
    headers: { 'content-type': request.headers.get('content-type') ?? '' },
  }).formData();
}

export async function readFormUpTo(request: Request, maxBytes: number) {
  const form = await readFormDataUpTo(request, maxBytes);
  return form && Object.fromEntries(form);
}

export const refuseLargeForm = () => failure(413, { error: 'request.invalid' as const });
