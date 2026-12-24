import { publishedContactFields } from '@marea/apps-kit';
import { openSiteScope, storeFormMessage } from '@marea/db';
import {
  cleanAnswers,
  contactMessageBytes,
  contactRequestSchema,
  contactSignature,
  LIMITS,
  publishedKey,
} from '@marea/schema';
import { parseJson, refuse } from './public-response.server.ts';
import {
  admitVisitor,
  answerVisitor,
  type Visitor,
  type VisitorDeps,
  type VisitorEnv,
} from './public-visitor.server.ts';

const OVERHEAD_BYTES = 3072;
const MAX_BODY_BYTES = LIMITS.contactMessageBytes + OVERHEAD_BYTES;
const PER_IP_PER_HOUR = 10;
const PER_SITE_PER_DAY = 100;

interface ContactEnv extends VisitorEnv {
  BUCKET: Pick<R2Bucket, 'get'>;
}

export interface ContactDeps extends VisitorDeps {
  env: ContactEnv;
}

const RULES = {
  scope: 'contact',
  schema: contactRequestSchema,
  tokenOf: (input: { turnstile: string }) => input.turnstile,
  maxBodyBytes: MAX_BODY_BYTES,
  perIpPerHour: PER_IP_PER_HOUR,
  perSitePerDay: PER_SITE_PER_DAY,
};

async function receive(request: Request, visitor: Visitor, deps: ContactDeps): Promise<Response> {
  const admitted = await admitVisitor(request, visitor, deps, RULES);
  if (admitted instanceof Response) return admitted;
  const { input } = admitted;
  const { siteId } = visitor;
  const published = await (await deps.env.BUCKET.get(publishedKey(siteId)))?.text();
  const fields = published === undefined ? undefined : publishedContactFields(parseJson(published));
  if (!fields) return refuse(409, 'contact.unavailable');
  if (input.form !== contactSignature(fields)) return refuse(409, 'contact.stale');
  const answers = cleanAnswers(fields, input.answers);
  const stored = answers && JSON.stringify(answers);
  if (!stored || contactMessageBytes(stored) > LIMITS.contactMessageBytes) {
    return refuse(400, 'request.invalid');
  }
  const scope = openSiteScope({ d1: deps.env.DB, now: deps.now });
  const outcome = await storeFormMessage(scope, siteId, {
    requestId: input.requestId,
    answers: stored,
  });
  if (outcome === 'full') return refuse(409, 'contact.inbox_full');
  return Response.json({ ok: true }, { status: 201, headers: { 'cache-control': 'no-store' } });
}

export const sendContact = (request: Request, deps: ContactDeps): Promise<Response> =>
  answerVisitor(request, deps, (visitor) => receive(request, visitor, deps));
