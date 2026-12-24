import {
  CONTACT_PATH,
  contactAnswerSchema,
  contactSignature,
  type ContactAnswers,
  type ContactError,
  type ContactField,
} from '@marea/schema';
import { postVisitor, type TransportProblem } from './visitor-post.ts';

export type ContactProblem = ContactError | TransportProblem;

type Outcome = { sent: true } | { problem: ContactProblem };

interface ContactOrder {
  fields: readonly ContactField[];
  answers: ContactAnswers;
  requestId: string;
  token: string;
}

export async function submitContact(frame: string, order: ContactOrder): Promise<Outcome> {
  const { fields, answers, requestId, token } = order;
  const posted = await postVisitor(frame, CONTACT_PATH, {
    requestId,
    form: contactSignature(fields),
    answers,
    turnstile: token,
  });
  if ('problem' in posted) return posted;
  const answer = contactAnswerSchema.safeParse(posted.body);
  if (!answer.success) return { problem: 'error.unexpected' };
  if ('error' in answer.data) return { problem: answer.data.error };
  return posted.ok ? { sent: true } : { problem: 'error.unexpected' };
}
