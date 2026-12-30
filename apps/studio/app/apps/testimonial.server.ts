import { publishedTestimonialForm } from '@marea/apps-kit';
import { testimonialFormText } from '@marea/i18n/site';
import { storeTestimonial } from '@marea/db';
import { consentVersion, testimonialFieldsSchema, testimonialRequestSchema } from '@marea/schema';
import { refuse } from '../lib/responses.server.ts';
import {
  FORM_LIMITS,
  onceBy,
  readPublishedPage,
  visitorCreated,
  visitorForm,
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

export const sendTestimonial = visitorForm({
  rules: RULES,
  prepare: async (input, { visitor, deps }) => {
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
  },
  store: async ({ input, ready, visitor, scope }) => {
    const outcome = await storeTestimonial(scope, visitor.siteId, {
      ...ready.fields,
      requestId: input.requestId,
      showName: input.showName,
      lang: input.lang,
      consentVersion: ready.version,
      consentText: ready.consentText,
    });
    return outcome === 'full' ? refuse(409, 'testimonial.full') : visitorCreated();
  },
});
