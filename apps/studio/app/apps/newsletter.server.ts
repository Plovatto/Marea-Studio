import { publishedConsent } from '@marea/apps-kit';
import { openSiteScope, storeMailingContact } from '@marea/db';
import { consentVersion, newsletterEmailSchema, newsletterRequestSchema } from '@marea/schema';
import { refuse } from './public-response.server.ts';
import {
  admitReady,
  answerVisitor,
  FORM_LIMITS,
  onceBy,
  readPublishedPage,
  type PublishedDeps,
  type Visitor,
} from './public-visitor.server.ts';

const MAX_BODY_BYTES = 4096;

const RULES = {
  scope: 'newsletter',
  schema: newsletterRequestSchema,
  tokenOf: (input: { turnstile: string }) => input.turnstile,
  maxBodyBytes: MAX_BODY_BYTES,
  ...FORM_LIMITS,
  once: onceBy('newsletter'),
};

async function receive(request: Request, visitor: Visitor, deps: PublishedDeps) {
  const { siteId } = visitor;
  const admitted = await admitReady(request, visitor, deps, RULES, async (input) => {
    const published = await readPublishedPage(deps, siteId, input.lang);
    if (published === undefined) return refuse(409, 'newsletter.unavailable');
    const consent = publishedConsent(published.page);
    if (consent === undefined) return refuse(409, 'newsletter.unavailable');
    const version = consentVersion(consent);
    if (input.form !== version) return refuse(409, 'newsletter.stale');
    const email = newsletterEmailSchema.safeParse(input.email);
    return email.success ? { consent, version, email: email.data } : refuse(400, 'request.invalid');
  });
  if (admitted instanceof Response) return admitted;
  const { input, ready } = admitted;
  const { consent, version, email } = ready;
  const scope = openSiteScope({ d1: deps.env.DB, now: deps.now });
  const outcome = await storeMailingContact(scope, siteId, {
    requestId: input.requestId,
    email,
    consentText: consent,
    consentVersion: version,
  });
  if (outcome === 'full') return refuse(409, 'newsletter.full');
  return Response.json({ ok: true }, { status: 201, headers: { 'cache-control': 'no-store' } });
}

export const joinMailingList = (request: Request, deps: PublishedDeps): Promise<Response> =>
  answerVisitor(request, deps, (visitor) => receive(request, visitor, deps));
