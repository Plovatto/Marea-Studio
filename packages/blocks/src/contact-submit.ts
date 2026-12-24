import {
  CONTACT_PATH,
  contactAnswerSchema,
  contactSignature,
  type ContactAnswers,
  type ContactError,
  type ContactField,
} from '@marea/schema';
import { postVisitor, settle, type TransportProblem } from './visitor-post.ts';

export type ContactProblem = ContactError | TransportProblem;

interface ContactOrder {
  fields: readonly ContactField[];
  answers: ContactAnswers;
  requestId: string;
  token: string;
}

export async function submitContact(frame: string, order: ContactOrder) {
  const { fields, answers, requestId, token } = order;
  const posted = await postVisitor(frame, CONTACT_PATH, {
    requestId,
    form: contactSignature(fields),
    answers,
    turnstile: token,
  });
  return settle(posted, contactAnswerSchema);
}
