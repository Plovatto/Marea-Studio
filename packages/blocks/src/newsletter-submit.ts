import {
  consentVersion,
  NEWSLETTER_PATH,
  newsletterAnswerSchema,
  type NewsletterError,
} from '@marea/schema';
import { postVisitor, settle, type TransportProblem } from './visitor-post.ts';

export type NewsletterProblem = NewsletterError | TransportProblem;

interface NewsletterOrder {
  email: string;
  consent: string;
  requestId: string;
  token: string;
}

export async function submitNewsletter(frame: string, order: NewsletterOrder) {
  const { email, consent, requestId, token } = order;
  const posted = await postVisitor(frame, NEWSLETTER_PATH, {
    requestId,
    form: consentVersion(consent),
    email,
    consent: true,
    turnstile: token,
  });
  return settle(posted, newsletterAnswerSchema);
}
