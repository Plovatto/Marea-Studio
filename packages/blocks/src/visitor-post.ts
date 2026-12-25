const REQUEST_TIMEOUT_MS = 45_000;

export type TransportProblem = 'network' | 'timeout';

export type Posted = { ok: boolean; body: unknown } | { problem: TransportProblem };

async function callVisitor(url: URL, init: RequestInit): Promise<Posted> {
  try {
    const response = await fetch(url, {
      ...init,
      credentials: 'omit',
      cache: 'no-store',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    return { ok: response.ok, body: await response.json().catch(() => null) };
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === 'TimeoutError';
    return { problem: timedOut ? 'timeout' : 'network' };
  }
}

export const postVisitor = (
  frame: string,
  path: string,
  payload: unknown,
  keepalive = false,
): Promise<Posted> =>
  callVisitor(new URL(path, frame), {
    method: 'POST',
    headers: { 'content-type': 'text/plain;charset=UTF-8' },
    body: JSON.stringify(payload),
    keepalive,
  });

export function getVisitor(
  frame: string,
  path: string,
  query: Readonly<Record<string, string>>,
): Promise<Posted> {
  const url = new URL(path, frame);
  url.search = new URLSearchParams(query).toString();
  return callVisitor(url, { method: 'GET' });
}

interface AnswerReader<Problem> {
  safeParse: (
    body: unknown,
  ) => { success: true; data: { ok: true } | { error: Problem } } | { success: false };
}

export function settle<Problem extends string>(
  posted: Posted,
  answer: AnswerReader<Problem>,
): { sent: true } | { problem: Problem | TransportProblem | 'error.unexpected' } {
  if ('problem' in posted) return posted;
  const read = answer.safeParse(posted.body);
  if (!read.success) return { problem: 'error.unexpected' };
  if ('error' in read.data) return { problem: read.data.error };
  return posted.ok ? { sent: true } : { problem: 'error.unexpected' };
}
