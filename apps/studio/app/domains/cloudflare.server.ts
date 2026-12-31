import { CLOUDFLARE_API_HOST, type HttpClient } from '@marea/http';
import { z } from 'zod';
import {
  ProviderUnavailable,
  type HostnameProvider,
  type ProviderHostname,
} from './provider.server.ts';

const DUPLICATE_HOSTNAME = 1406;

const failedStatuses = new Set([
  'blocked',
  'deleted',
  'moved',
  'pending_blocked',
  'pending_deletion',
  'test_blocked',
  'test_failed',
]);

const hostnameResult = z.looseObject({
  id: z.string().min(1).max(100),
  hostname: z.string().max(253),
  status: z.string().max(100),
  ssl: z.looseObject({ status: z.string().max(100).optional() }).optional(),
});

const envelope = z.looseObject({
  success: z.boolean(),
  errors: z.array(z.looseObject({ code: z.number().optional() })).default([]),
  result: z.unknown().optional(),
});

type HostnameResult = z.infer<typeof hostnameResult>;

function observationOf(result: HostnameResult): ProviderHostname {
  const ssl = result.ssl?.status;
  if (failedStatuses.has(result.status)) {
    return { providerId: result.id, state: 'error', reason: 'dns' };
  }
  if (ssl?.includes('timed_out')) return { providerId: result.id, state: 'error', reason: 'ssl' };
  const active = result.status === 'active' && (ssl === undefined || ssl === 'active');
  return { providerId: result.id, state: active ? 'active' : 'pending' };
}

const refused: ProviderHostname = { providerId: null, state: 'error', reason: 'provider' };

export function createCloudflareHostnames(
  http: HttpClient,
  credentials: { token: string; zoneId: string },
): HostnameProvider {
  const base = `https://${CLOUDFLARE_API_HOST}/client/v4/zones/${credentials.zoneId}/custom_hostnames`;
  const headers = {
    authorization: `Bearer ${credentials.token}`,
    'content-type': 'application/json',
  };

  async function call(url: string, init: RequestInit = {}) {
    const response = await http(url, { ...init, headers }).catch(() => {
      throw new ProviderUnavailable();
    });
    const retryable = response.status >= 500 || [401, 403, 429].includes(response.status);
    const parsed = envelope.safeParse(await response.json().catch(() => null));
    if (retryable || !parsed.success) throw new ProviderUnavailable();
    return { status: response.status, body: parsed.data };
  }

  async function lookup(hostname: string) {
    const { body } = await call(`${base}?hostname=${encodeURIComponent(hostname)}`);
    const found = z.array(hostnameResult).safeParse(body.result);
    return found.success ? found.data.find((entry) => entry.hostname === hostname) : undefined;
  }

  async function ensure(hostname: string): Promise<ProviderHostname> {
    const { body } = await call(base, {
      method: 'POST',
      body: JSON.stringify({
        hostname,
        ssl: { method: 'http', type: 'dv', settings: { min_tls_version: '1.2' } },
      }),
    });
    const created = hostnameResult.safeParse(body.result);
    if (body.success && created.success) return observationOf(created.data);
    const duplicate = body.errors.some((error) => error.code === DUPLICATE_HOSTNAME);
    const existing = duplicate ? await lookup(hostname) : undefined;
    return existing ? observationOf(existing) : refused;
  }

  async function check(providerId: string): Promise<ProviderHostname> {
    const { status, body } = await call(`${base}/${encodeURIComponent(providerId)}`);
    if (status === 404) return refused;
    const result = hostnameResult.safeParse(body.result);
    if (!body.success || !result.success) throw new ProviderUnavailable();
    return observationOf(result.data);
  }

  async function remove(providerId: string) {
    const { status, body } = await call(`${base}/${encodeURIComponent(providerId)}`, {
      method: 'DELETE',
    });
    if (status !== 404 && !body.success) throw new ProviderUnavailable();
  }

  async function find(hostname: string) {
    return (await lookup(hostname))?.id;
  }

  return { ensure, find, check, remove };
}
