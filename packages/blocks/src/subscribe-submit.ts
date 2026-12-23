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

const REQUEST_TIMEOUT_MS = 45_000;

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
  try {
    const response = await fetch(new URL(SUBSCRIBE_PATH, frame), {
      method: 'POST',
      headers: { 'content-type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify({ planId, cycle, ...entry, turnstile: token }),
      credentials: 'omit',
      cache: 'no-store',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const answer = subscribeAnswerSchema.safeParse(await response.json().catch(() => null));
    if (!answer.success) return { problem: 'error.unexpected' };
    if ('error' in answer.data) return { problem: answer.data.error };
    return response.ok ? { status: answer.data.status } : { problem: 'error.unexpected' };
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === 'TimeoutError';
    return { problem: timedOut ? 'timeout' : 'network' };
  }
}
