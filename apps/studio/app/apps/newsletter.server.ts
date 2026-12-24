import { publishedConsent, publishedMainLanguage } from '@marea/apps-kit';
import { openSiteScope, storeMailingContact } from '@marea/db';
import { consentVersion, newsletterEmailSchema, newsletterRequestSchema } from '@marea/schema';
import { refuse } from './public-response.server.ts';
import {
  admitVisitor,
  answerVisitor,
  FORM_LIMITS,
  readPublishedJson,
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
};

async function receive(request: Request, visitor: Visitor, deps: PublishedDeps) {
  const admitted = await admitVisitor(request, visitor, deps, RULES);
  if (admitted instanceof Response) return admitted;
  const { input } = admitted;
  const { siteId } = visitor;
  const main = await readPublishedJson(deps, siteId);
  const mainLanguage = publishedMainLanguage(main);
  if (mainLanguage === undefined) return refuse(409, 'newsletter.unavailable');
  const page =
    input.lang === mainLanguage ? main : await readPublishedJson(deps, siteId, input.lang);
  const consent = publishedConsent(page);
  if (consent === undefined) return refuse(409, 'newsletter.unavailable');
  const version = consentVersion(consent);
  if (input.form !== version) return refuse(409, 'newsletter.stale');
  const email = newsletterEmailSchema.safeParse(input.email);
  if (!email.success) return refuse(400, 'request.invalid');
  const scope = openSiteScope({ d1: deps.env.DB, now: deps.now });
  const outcome = await storeMailingContact(scope, siteId, {
    requestId: input.requestId,
    email: email.data,
    consentText: consent,
    consentVersion: version,
  });
  if (outcome === 'full') return refuse(409, 'newsletter.full');
  return Response.json({ ok: true }, { status: 201, headers: { 'cache-control': 'no-store' } });
}

export const joinMailingList = (request: Request, deps: PublishedDeps): Promise<Response> =>
  answerVisitor(request, deps, (visitor) => receive(request, visitor, deps));
