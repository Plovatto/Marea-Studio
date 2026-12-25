const REQUEST_TIMEOUT_MS = 45_000;

export type TransportProblem = 'network' | 'timeout';

export type Posted = { ok: boolean; body: unknown } | { problem: TransportProblem };

export async function postVisitor(
  frame: string,
  path: string,
  payload: unknown,
  keepalive = false,
): Promise<Posted> {
  try {
    const response = await fetch(new URL(path, frame), {
      method: 'POST',
      headers: { 'content-type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify(payload),
      credentials: 'omit',
      cache: 'no-store',
      keepalive,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    return { ok: response.ok, body: await response.json().catch(() => null) };
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === 'TimeoutError';
    return { problem: timedOut ? 'timeout' : 'network' };
  }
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
