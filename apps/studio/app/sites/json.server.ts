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
