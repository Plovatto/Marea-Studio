import { asaasWebhookToken, readAsaasEvent, sameToken } from '@marea/apps-kit';
import { applyCancelEvent, applyChargeEvent, openSiteScope, siteIdSchema } from '@marea/db';
import type { PlansDeps } from './subscribe.ts';
import { readBody, refuse } from './respond.ts';

const MAX_BODY_BYTES = 64 * 1024;

export async function receiveAsaasEvent(
  request: Request,
  rawSiteId: string | undefined,
  deps: Omit<PlansDeps, 'fetcher'>,
): Promise<Response> {
  const siteId = siteIdSchema.safeParse(rawSiteId);
  if (!siteId.success) return refuse(404, 'site.not_found');
  const secret = deps.env.ASAAS_WEBHOOK_TOKEN;
  if (!secret) return refuse(503, 'subscribe.unavailable');
  const expected = await asaasWebhookToken(secret, siteId.data);
  if (!sameToken(request.headers.get('asaas-access-token') ?? '', expected)) {
    return refuse(401, 'request.forbidden');
  }
  const body = await readBody(request, MAX_BODY_BYTES);
  if (body === 'too_large') return refuse(413, 'request.invalid');
  const event = readAsaasEvent(body);
  if (!event) return refuse(400, 'request.invalid');
  const scope = openSiteScope({ d1: deps.env.DB, now: deps.now });
  if (event.kind === 'charge') await applyChargeEvent(scope, siteId.data, event.charge);
  if (event.kind === 'cancel') await applyCancelEvent(scope, siteId.data, event.cancel);
  return Response.json({ ok: true }, { headers: { 'cache-control': 'no-store' } });
}
