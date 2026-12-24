import {
  SUBSCRIBE_PATH,
  subscribeAnswerSchema,
  subscriberDocument,
  subscriberEmail,
  subscriberName,
  type SubscribeError,
  type SubscribeStatus,
  type SubscriptionCycle,
} from '@marea/schema';
import { postVisitor } from './visitor-post.ts';

export const FIELDS = ['name', 'email', 'document'] as const;

export type Field = (typeof FIELDS)[number];

export type Entry = Record<Field, string>;

export type Problem = SubscribeError | 'network' | 'timeout';

type Outcome = { status: SubscribeStatus } | { problem: Problem };

interface Order {
  planId: string;
  cycle: SubscriptionCycle;
  entry: Entry;
  token: string;
}

const RULES = {
  name: subscriberName,
  email: subscriberEmail,
  document: subscriberDocument,
} as const;

export const invalidFields = (entry: Entry): Field[] =>
  FIELDS.filter((field) => !RULES[field].safeParse(entry[field]).success);

export async function submitSubscription(frame: string, order: Order): Promise<Outcome> {
  const { planId, cycle, entry, token } = order;
  const posted = await postVisitor(frame, SUBSCRIBE_PATH, {
    planId,
    cycle,
    ...entry,
    turnstile: token,
  });
  if ('problem' in posted) return posted;
  const answer = subscribeAnswerSchema.safeParse(posted.body);
  if (!answer.success) return { problem: 'error.unexpected' };
  if ('error' in answer.data) return { problem: answer.data.error };
  return posted.ok ? { status: answer.data.status } : { problem: 'error.unexpected' };
}
