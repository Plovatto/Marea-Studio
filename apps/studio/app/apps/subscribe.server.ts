import {
  asaasEnvironmentSchema,
  asaasSecretBinding,
  firstDueDate,
  quotePlan,
  startAsaasSubscription,
  subscribeSchema,
} from '@marea/apps-kit';
import { decryptSecret } from '@marea/crypto';
import {
  DbError,
  dropUnlinkedSubscriber,
  linkAsaasSubscription,
  openSiteScope,
  readSiteAppSecret,
  startSubscriber,
} from '@marea/db';
import { publishedKey } from '@marea/schema';
import { logFailure } from '@marea/worker-kit';
import type { z } from 'zod';
import { parseJson, refuse } from './public-response.server.ts';
import {
  admitVisitor,
  answerVisitor,
  type Visitor,
  type VisitorDeps,
  type VisitorEnv,
} from './public-visitor.server.ts';

const MAX_BODY_BYTES = 4096;
const PER_IP_PER_HOUR = 10;
const PER_SITE_PER_DAY = 100;
const APP_ID = 'plans';

export interface PlansEnv extends VisitorEnv {
  BUCKET: Pick<R2Bucket, 'get'>;
  ASAAS_WEBHOOK_TOKEN?: string | undefined;
}

export interface PlansDeps extends VisitorDeps {
  env: PlansEnv;
  masterKey: string | null;
}

async function asaasAccount(deps: PlansDeps, siteId: string, masterKey: string) {
  const scope = openSiteScope({ d1: deps.env.DB, now: deps.now });
  const stored = await readSiteAppSecret(scope, siteId, APP_ID);
  const environment = asaasEnvironmentSchema.safeParse(stored?.environment);
  if (!stored || !environment.success) return undefined;
  const apiKey = await decryptSecret(masterKey, stored.ciphertext, asaasSecretBinding(siteId));
  return apiKey ? { apiKey, environment: environment.data, fetcher: deps.fetcher } : undefined;
}

const RULES = {
  scope: 'subscribe',
  schema: subscribeSchema,
  tokenOf: (input: z.infer<typeof subscribeSchema>) => input.turnstile,
  maxBodyBytes: MAX_BODY_BYTES,
  perIpPerHour: PER_IP_PER_HOUR,
  perSitePerDay: PER_SITE_PER_DAY,
};

async function enroll(request: Request, visitor: Visitor, deps: PlansDeps): Promise<Response> {
  const { masterKey } = deps;
  if (!masterKey) return refuse(503, 'subscribe.unavailable');
  const admitted = await admitVisitor(request, visitor, deps, RULES);
  if (admitted instanceof Response) return admitted;
  const { input, now } = admitted;
  const { siteId } = visitor;
  const published = await (await deps.env.BUCKET.get(publishedKey(siteId)))?.text();
  const quote = published === undefined ? undefined : quotePlan(parseJson(published), input);
  const account = quote && (await asaasAccount(deps, siteId, masterKey));
  if (!quote || !account) return refuse(409, 'subscribe.unavailable');
  const scope = openSiteScope({ d1: deps.env.DB, now: deps.now });
  const { planId, cycle, name, email, document } = input;
  let started: Awaited<ReturnType<typeof startSubscriber>>;
  try {
    started = await startSubscriber(scope, siteId, {
      planId,
      cycle,
      name,
      email,
      amountMinor: quote.amountMinor,
      trialDays: quote.trialDays,
    });
  } catch (error) {
    if (error instanceof DbError && error.code === 'CONFLICT') {
      return refuse(409, 'subscribe.duplicate');
    }
    throw error;
  }
  const result = await startAsaasSubscription(account, {
    subscriberId: started.id,
    name,
    email,
    document,
    cycle,
    amountMinor: quote.amountMinor,
    nextDueDate: firstDueDate(now, quote.trialDays),
    askCard: quote.askCard,
    description: quote.planName,
  });
  if (!result.ok) {
    await dropUnlinkedSubscriber(scope, siteId, started.id);
    return result.reason === 'rejected'
      ? refuse(400, 'subscribe.rejected')
      : refuse(502, 'asaas.unavailable');
  }
  const link = { customerId: result.customerId, subscriptionId: result.subscriptionId };
  const linked = await linkAsaasSubscription(scope, siteId, started.id, link).catch(
    (error: unknown) => {
      logFailure('subscriber link failed', error, siteId, started.id);
      return false;
    },
  );
  if (!linked) console.error('subscriber link deferred to the Asaas webhook', siteId);
  return Response.json(
    { ok: true, status: started.status },
    { status: 201, headers: { 'cache-control': 'no-store' } },
  );
}

export const subscribe = (request: Request, deps: PlansDeps): Promise<Response> =>
  answerVisitor(request, deps, (visitor) => enroll(request, visitor, deps));
