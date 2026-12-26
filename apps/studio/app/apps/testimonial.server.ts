import { publishedTestimonialForm } from '@marea/apps-kit';
import { testimonialFormText } from '@marea/i18n';
import { openSiteScope, storeTestimonial } from '@marea/db';
import { consentVersion, testimonialFieldsSchema, testimonialRequestSchema } from '@marea/schema';
import { refuse } from './public-response.server.ts';
import {
  admitReady,
  readPublishedPage,
  answerVisitor,
  FORM_LIMITS,
  onceBy,
  type PublishedDeps,
  type Visitor,
} from './public-visitor.server.ts';

const MAX_BODY_BYTES = 8192;

const RULES = {
  scope: 'testimonial',
  schema: testimonialRequestSchema,
  tokenOf: (input: { turnstile: string }) => input.turnstile,
  maxBodyBytes: MAX_BODY_BYTES,
  ...FORM_LIMITS,
  once: onceBy('testimonial'),
};

async function receive(request: Request, visitor: Visitor, deps: PublishedDeps) {
  const admitted = await admitReady(request, visitor, deps, RULES, async (input) => {
    const published = await readPublishedPage(deps, visitor.siteId, input.lang);
    if (published === undefined || !publishedTestimonialForm(published.page)) {
      return refuse(409, 'testimonial.unavailable');
    }
    const consentText = testimonialFormText(input.lang);
    const version = consentVersion(consentText);
    if (input.form !== version) return refuse(409, 'testimonial.stale');
    const fields = testimonialFieldsSchema.safeParse({
      author: input.author,
      role: input.role,
      text: input.text,
    });
    return fields.success
      ? { consentText, version, fields: fields.data }
      : refuse(400, 'request.invalid');
  });
  if (admitted instanceof Response) return admitted;
  const { input, ready } = admitted;
  const { consentText, version, fields } = ready;
  const scope = openSiteScope({ d1: deps.env.DB, now: deps.now });
  const outcome = await storeTestimonial(scope, visitor.siteId, {
    ...fields,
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
