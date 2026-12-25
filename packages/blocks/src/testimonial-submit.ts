import {
  consentVersion,
  TESTIMONIAL_PATH,
  testimonialAnswerSchema,
  type TestimonialError,
} from '@marea/schema';
import { postVisitor, settle, type TransportProblem } from './visitor-post.ts';

export type TestimonialProblem = TestimonialError | TransportProblem;

interface TestimonialOrder {
  author: string;
  role: string;
  text: string;
  showName: boolean;
  formText: string;
  requestId: string;
  token: string;
  lang: string;
}

export async function submitTestimonial(frame: string, order: TestimonialOrder) {
  const { formText, requestId, token, lang, ...answers } = order;
  const posted = await postVisitor(frame, TESTIMONIAL_PATH, {
    requestId,
    form: consentVersion(formText),
    lang,
    ...answers,
    turnstile: token,
  });
  return settle(posted, testimonialAnswerSchema);
}
