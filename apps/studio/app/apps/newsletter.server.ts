import { publishedConsent } from '@marea/apps-kit';
import { storeMailingContact } from '@marea/db';
import { consentVersion, newsletterEmailSchema, newsletterRequestSchema } from '@marea/schema';
import { refuse } from '../lib/responses.server.ts';
import {
  FORM_LIMITS,
  onceBy,
  readPublishedPage,
  visitorCreated,
  visitorForm,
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

export const joinMailingList = visitorForm({
  rules: RULES,
  prepare: async (input, { visitor, deps }) => {
    const published = await readPublishedPage(deps, visitor.siteId, input.lang);
    if (published === undefined) return refuse(409, 'newsletter.unavailable');
    const consent = publishedConsent(published.page);
    if (consent === undefined) return refuse(409, 'newsletter.unavailable');
    const version = consentVersion(consent);
    if (input.form !== version) return refuse(409, 'newsletter.stale');
    const email = newsletterEmailSchema.safeParse(input.email);
    return email.success ? { consent, version, email: email.data } : refuse(400, 'request.invalid');
  },
  store: async ({ input, ready, visitor, scope }) => {
    const outcome = await storeMailingContact(scope, visitor.siteId, {
      requestId: input.requestId,
      email: ready.email,
      consentText: ready.consent,
      consentVersion: ready.version,
    });
    return outcome === 'full' ? refuse(409, 'newsletter.full') : visitorCreated();
  },
});
