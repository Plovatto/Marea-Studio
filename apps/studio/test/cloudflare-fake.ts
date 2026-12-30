export interface FakeHostname {
  id: string;
  hostname: string;
  status: string;
  ssl: { status: string };
}

export const cloudflare = {
  mode: 'ok' as 'ok' | 'down' | 'forbidden' | 'refuse' | 'limited',
  hook: null as (() => Promise<unknown>) | null,
  created: { status: 'pending', ssl: 'pending_validation' },
  hostnames: new Map<string, FakeHostname>(),
  calls: [] as { method: string; path: string; token: string; body: string }[],
  sequence: 0,
};

export function resetCloudflare() {
  cloudflare.mode = 'ok';
  cloudflare.hook = null;
  cloudflare.created = { status: 'pending', ssl: 'pending_validation' };
  cloudflare.hostnames.clear();
  cloudflare.calls.length = 0;
  cloudflare.sequence = 0;
}

export const ZONE = 'a'.repeat(32);
export const TOKEN = 'test-cloudflare-token-0123456789';

const failure = (status: number, code: number) =>
  Response.json({ success: false, errors: [{ code }], result: null }, { status });

const success = (result: unknown, status = 200) =>
  Response.json({ success: true, errors: [], result }, { status });

function create(body: string) {
  const { hostname } = JSON.parse(body) as { hostname: string };
  if (cloudflare.mode === 'refuse') return failure(400, 1407);
  if ([...cloudflare.hostnames.values()].some((entry) => entry.hostname === hostname)) {
    return failure(409, 1406);
  }
  cloudflare.sequence += 1;
  const entry = {
    id: `cf-${String(cloudflare.sequence)}`,
    hostname,
    status: cloudflare.created.status,
    ssl: { status: cloudflare.created.ssl },
  };
  cloudflare.hostnames.set(entry.id, entry);
  return success(entry, 201);
}

export async function answerCloudflare(
  url: URL,
  headers: Headers,
  method: string,
  body: string,
): Promise<Response> {
  cloudflare.calls.push({
    method,
    path: `${url.pathname}${url.search}`,
    token: headers.get('authorization') ?? '',
    body,
  });
  if (cloudflare.mode === 'down') return Response.json({}, { status: 503 });
  if (cloudflare.mode === 'forbidden') return failure(403, 10000);
  if (cloudflare.mode === 'limited') return failure(429, 971);
  await cloudflare.hook?.();
  const [, , , , zone, , id] = url.pathname.split('/');
  if (zone !== ZONE) return failure(404, 7003);
  if (method === 'POST') return create(body);
  if (id === undefined) {
    const wanted = url.searchParams.get('hostname');
    return success([...cloudflare.hostnames.values()].filter((entry) => entry.hostname === wanted));
  }
  const entry = cloudflare.hostnames.get(id);
  if (!entry) return failure(404, 1409);
  if (method === 'DELETE') {
    cloudflare.hostnames.delete(id);
    return success({ id });
  }
  return success(entry);
}
