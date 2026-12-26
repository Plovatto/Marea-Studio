import {
  BOOKING_BUSY_PATH,
  BOOKING_PATH,
  bookingAnswerSchema,
  bookingBusyReplySchema,
  type BookingError,
  type PhoneCountry,
} from '@marea/schema';
import { getVisitor, postVisitor, settle, type TransportProblem } from './visitor-post.ts';

export type BookingProblem = BookingError | TransportProblem;

interface BookingOrder {
  requestId: string;
  form: string;
  serviceId: string;
  start: number;
  name: string;
  phoneCountry: PhoneCountry;
  phone: string;
  email: string;
  token: string;
}

export async function submitBooking(
  frame: string,
  order: BookingOrder,
): Promise<
  { sent: true; status: 'pending' | 'confirmed'; serviceName: string } | { problem: BookingProblem }
> {
  const { token, ...request } = order;
  const posted = await postVisitor(frame, BOOKING_PATH, { ...request, turnstile: token });
  const settled = settle(posted, bookingAnswerSchema);
  if (!('sent' in settled)) return settled;
  const answer = 'body' in posted ? bookingAnswerSchema.safeParse(posted.body) : undefined;
  if (answer?.success && 'status' in answer.data) {
    return { sent: true, status: answer.data.status, serviceName: answer.data.serviceName };
  }
  return { problem: 'error.unexpected' };
}

export async function readBusy(
  frame: string,
  form: string,
  day: string,
): Promise<{ busy: number[] } | { problem: BookingProblem }> {
  const posted = await getVisitor(frame, BOOKING_BUSY_PATH, { form, day });
  if ('problem' in posted) return posted;
  const answer = bookingBusyReplySchema.safeParse(posted.body);
  if (!answer.success) return { problem: 'error.unexpected' };
  if ('error' in answer.data) return { problem: answer.data.error };
  return posted.ok ? { busy: answer.data.busy } : { problem: 'error.unexpected' };
}
