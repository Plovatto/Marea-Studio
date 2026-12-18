import { siteIdSchema } from '@marea/db';
import type { ErrorCode } from '@marea/i18n';

export const refuse = (status: number, error: ErrorCode, params?: Record<string, number>) =>
  Response.json({ error, params }, { status });

export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export const siteIdOf = (raw: string | undefined) => {
  const parsed = siteIdSchema.safeParse(raw);
  return parsed.success ? parsed.data : undefined;
};

export const declaredLength = (request: Request) =>
  Number(request.headers.get('content-length') ?? 0);

export async function readSmallJson(request: Request, maxBytes: number): Promise<unknown> {
  if (declaredLength(request) > maxBytes) return undefined;
  const text = await request.text();
  return text.length > maxBytes ? undefined : parseJson(text);
}
