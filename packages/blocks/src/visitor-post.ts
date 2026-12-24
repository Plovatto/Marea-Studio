const REQUEST_TIMEOUT_MS = 45_000;

export type TransportProblem = 'network' | 'timeout';

export type Posted = { ok: boolean; body: unknown } | { problem: TransportProblem };

export async function postVisitor(frame: string, path: string, payload: unknown): Promise<Posted> {
  try {
    const response = await fetch(new URL(path, frame), {
      method: 'POST',
      headers: { 'content-type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify(payload),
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
