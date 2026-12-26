import { publishedContactFields } from '@marea/apps-kit';
import { openSiteScope, storeFormMessage } from '@marea/db';
import {
  cleanAnswers,
  contactAnswersFit,
  contactRequestSchema,
  contactSignature,
  LIMITS,
} from '@marea/schema';
import { refuse } from './public-response.server.ts';
import {
  admitReady,
  answerVisitor,
  FORM_LIMITS,
  onceBy,
  readPublishedJson,
  type PublishedDeps,
  type Visitor,
} from './public-visitor.server.ts';

const OVERHEAD_BYTES = 3072;
const MAX_BODY_BYTES = LIMITS.contactMessageBytes + OVERHEAD_BYTES;
const RULES = {
  scope: 'contact',
  schema: contactRequestSchema,
  tokenOf: (input: { turnstile: string }) => input.turnstile,
  maxBodyBytes: MAX_BODY_BYTES,
  ...FORM_LIMITS,
  once: onceBy('contact'),
};

async function receive(request: Request, visitor: Visitor, deps: PublishedDeps): Promise<Response> {
  const { siteId } = visitor;
  const admitted = await admitReady(request, visitor, deps, RULES, async (input) => {
    const fields = publishedContactFields(await readPublishedJson(deps, siteId));
    if (!fields) return refuse(409, 'contact.unavailable');
    if (input.form !== contactSignature(fields)) return refuse(409, 'contact.stale');
    const answers = cleanAnswers(fields, input.answers);
    return !answers || !contactAnswersFit(answers) ? refuse(400, 'request.invalid') : answers;
  });
  if (admitted instanceof Response) return admitted;
  const { input, ready: answers } = admitted;
  const scope = openSiteScope({ d1: deps.env.DB, now: deps.now });
  const outcome = await storeFormMessage(scope, siteId, {
    requestId: input.requestId,
    answers: JSON.stringify(answers),
  });
  if (outcome === 'full') return refuse(409, 'contact.inbox_full');
  return Response.json({ ok: true }, { status: 201, headers: { 'cache-control': 'no-store' } });
}

export const sendContact = (request: Request, deps: PublishedDeps): Promise<Response> =>
  answerVisitor(request, deps, (visitor) => receive(request, visitor, deps));
