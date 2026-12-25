import { pendingExpired, type BookingStatus } from '@marea/schema';
import { z } from 'zod';
import { messageIdSchema } from './contact.ts';

export const bookingAction = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('approve'), bookingId: messageIdSchema }),
  z.strictObject({ action: z.literal('decline'), bookingId: messageIdSchema }),
  z.strictObject({
    action: z.literal('cancel'),
    bookingId: messageIdSchema,
    confirm: z.literal(true),
  }),
]);

export type BookingAction = z.infer<typeof bookingAction>['action'];

export const BOOKING_ACTIONS = {
  approve: { from: 'pending', to: 'confirmed' },
  decline: { from: 'pending', to: 'declined' },
  cancel: { from: 'confirmed', to: 'canceled' },
} as const satisfies Record<BookingAction, { from: BookingStatus; to: BookingStatus }>;

export type BookingVerdict = 'go' | 'same' | 'changed' | 'expired' | 'start_passed';

interface BookingFacts {
  status: BookingStatus;
  start: number;
  createdAt: number;
}

export const bookingExpired = (booking: Readonly<BookingFacts>, now: number): boolean =>
  booking.status === 'expired' ||
  (booking.status === 'pending' && pendingExpired(booking.createdAt, now));

export function judgeBookingAction(
  action: BookingAction,
  booking: Readonly<BookingFacts>,
  now: number,
): BookingVerdict {
  const { from, to } = BOOKING_ACTIONS[action];
  if (booking.status === to) return 'same';
  if (bookingExpired(booking, now)) return 'expired';
  if (booking.status !== from) return 'changed';
  if (action === 'approve' && booking.start <= now) return 'start_passed';
  return 'go';
}
