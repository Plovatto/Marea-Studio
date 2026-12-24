import { publishedTestimonialForm } from '@marea/apps-kit';
import { createTranslator, testimonialSend } from '@marea/i18n';
import { openSiteScope, storeTestimonial } from '@marea/db';
import { consentVersion, testimonialFieldsSchema, testimonialRequestSchema } from '@marea/schema';
import { refuse } from './public-response.server.ts';
import {
  admitOnPage,
  answerVisitor,
  FORM_LIMITS,
  type PublishedDeps,
  type Visitor,
} from './public-visitor.server.ts';

const MAX_BODY_BYTES = 8192;

const t = createTranslator(testimonialSend);

const RULES = {
  scope: 'testimonial',
  schema: testimonialRequestSchema,
  tokenOf: (input: { turnstile: string }) => input.turnstile,
  maxBodyBytes: MAX_BODY_BYTES,
  ...FORM_LIMITS,
};

const LIVE = { check: publishedTestimonialForm, error: 'testimonial.unavailable' } as const;

async function receive(request: Request, visitor: Visitor, deps: PublishedDeps) {
  const admitted = await admitOnPage(request, visitor, deps, RULES, LIVE);
  if (admitted instanceof Response) return admitted;
  const { input } = admitted;
  const consentText = t(input.lang, 'permissionLegend');
  const version = consentVersion(consentText);
  if (input.form !== version) return refuse(409, 'testimonial.stale');
  const fields = testimonialFieldsSchema.safeParse({
    author: input.author,
    role: input.role,
    text: input.text,
  });
  if (!fields.success) return refuse(400, 'request.invalid');
  const scope = openSiteScope({ d1: deps.env.DB, now: deps.now });
  const outcome = await storeTestimonial(scope, visitor.siteId, {
    ...fields.data,
    requestId: input.requestId,
    showName: input.showName,
    lang: input.lang,
    consentVersion: version,
    consentText,
  });
  if (outcome === 'full') return refuse(409, 'testimonial.full');
  return Response.json({ ok: true }, { status: 201, headers: { 'cache-control': 'no-store' } });
}

export const sendTestimonial = (request: Request, deps: PublishedDeps): Promise<Response> =>
  answerVisitor(request, deps, (visitor) => receive(request, visitor, deps));
