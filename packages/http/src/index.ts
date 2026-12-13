const TIMEOUT_MS = 10_000;

export type HttpClient = (url: string, init?: RequestInit) => Promise<Response>;

export function createHttpClient(
  allowedHosts: readonly string[],
  fetcher: typeof fetch = (input, init) => fetch(input, init),
): HttpClient {
  return async (url, init) => {
    const target = new URL(url);
    const allowed =
      target.protocol === 'https:' &&
      !target.port &&
      !target.username &&
      !target.password &&
      allowedHosts.includes(target.hostname);
    if (!allowed) throw new Error(`outbound host not allowed: ${target.hostname}`);
    return fetcher(target, {
      ...init,
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  };
}
