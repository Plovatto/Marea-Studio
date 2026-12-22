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

export async function readBody(request: Request, maxBytes: number): Promise<unknown> {
  const declared = Number(request.headers.get('content-length') ?? '0');
  if (declared > maxBytes) return 'too_large';
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > maxBytes) return 'too_large';
  return parseJson(new TextDecoder().decode(bytes));
}
