import { publishedContactFields } from '@marea/apps-kit';
import { storeFormMessage } from '@marea/db';
import {
  cleanAnswers,
  contactAnswersFit,
  contactRequestSchema,
  contactSignature,
  LIMITS,
} from '@marea/schema';
import { refuse } from '../lib/responses.server.ts';
import {
  FORM_LIMITS,
  onceBy,
  readPublishedJson,
  visitorCreated,
  visitorForm,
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

export const sendContact = visitorForm({
  rules: RULES,
  prepare: async (input, { visitor, deps }) => {
    const fields = publishedContactFields(await readPublishedJson(deps, visitor.siteId));
    if (!fields) return refuse(409, 'contact.unavailable');
    if (input.form !== contactSignature(fields)) return refuse(409, 'contact.stale');
    const answers = cleanAnswers(fields, input.answers);
    return !answers || !contactAnswersFit(answers) ? refuse(400, 'request.invalid') : answers;
  },
  store: async ({ input, ready: answers, visitor, scope }) => {
    const outcome = await storeFormMessage(scope, visitor.siteId, {
      requestId: input.requestId,
      answers: JSON.stringify(answers),
    });
    return outcome === 'full' ? refuse(409, 'contact.inbox_full') : visitorCreated();
  },
});
