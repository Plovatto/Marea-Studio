import { BOOKING_STATUSES, LIMITS, type BookingStatus } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import {
  BOOKING_ACTIONS,
  bookingAction,
  bookingExpired,
  judgeBookingAction,
  publishedBookingZone,
  visibleModules,
  type BookingAction,
} from '../src/index.ts';

const HOUR = 60 * 60 * 1000;
const NOW = Date.UTC(2026, 5, 10, 15);
const ID = '0000019b-0001-7000-8000-000000000001';

const facts = (status: BookingStatus, patch: { start?: number; createdAt?: number } = {}) => ({
  status,
  start: NOW + 5 * HOUR,
  createdAt: NOW - HOUR,
  ...patch,
});

describe('the booking action input', () => {
  it('accepts approve and decline with only the id, and cancel only with the confirmation', () => {
    expect(bookingAction.safeParse({ action: 'approve', bookingId: ID }).success).toBe(true);
    expect(bookingAction.safeParse({ action: 'decline', bookingId: ID }).success).toBe(true);
    expect(
      bookingAction.safeParse({ action: 'cancel', bookingId: ID, confirm: true }).success,
    ).toBe(true);
    expect(bookingAction.safeParse({ action: 'cancel', bookingId: ID }).success).toBe(false);
    expect(
      bookingAction.safeParse({ action: 'cancel', bookingId: ID, confirm: false }).success,
    ).toBe(false);
  });

  it.each([
    [{}],
    [{ action: 'approve' }],
    [{ action: 'approve', bookingId: 'nope' }],
    [{ action: 'approve', bookingId: ID.replace('7000', '4000') }],
    [{ action: 'approve', bookingId: ID, confirm: true }],
    [{ action: 'decline', bookingId: ID, confirm: true }],
    [{ action: 'approve', bookingId: ID, status: 'confirmed' }],
    [{ action: 'expire', bookingId: ID }],
    [{ action: 'delete', bookingId: ID }],
    [{ action: 'cancel', bookingId: ID, confirm: true, live: true }],
  ])('rejects %j', (input) => {
    expect(bookingAction.safeParse(input).success).toBe(false);
  });

  it('turns an upper case id into the stored lower case one', () => {
    const parsed = bookingAction.parse({ action: 'approve', bookingId: ID.toUpperCase() });

    expect(parsed.bookingId).toBe(ID);
  });

  it('only ever moves to states the owner may move to', () => {
    for (const { from, to } of Object.values(BOOKING_ACTIONS)) {
      expect(BOOKING_STATUSES).toContain(from);
      expect(BOOKING_STATUSES).toContain(to);
      expect(to).not.toBe('expired');
    }
  });
});

describe('judging an action against the booking as it is now', () => {
  const ACTIONS = Object.keys(BOOKING_ACTIONS) as BookingAction[];

  it.each([
    ['approve', 'pending', 'go'],
    ['approve', 'confirmed', 'same'],
    ['approve', 'declined', 'changed'],
    ['approve', 'canceled', 'changed'],
    ['approve', 'expired', 'expired'],
    ['decline', 'pending', 'go'],
    ['decline', 'confirmed', 'changed'],
    ['decline', 'declined', 'same'],
    ['decline', 'canceled', 'changed'],
    ['decline', 'expired', 'expired'],
    ['cancel', 'pending', 'changed'],
    ['cancel', 'confirmed', 'go'],
    ['cancel', 'declined', 'changed'],
    ['cancel', 'canceled', 'same'],
    ['cancel', 'expired', 'expired'],
  ] as const)('%s on a %s booking is %s', (action, status, expected) => {
    expect(judgeBookingAction(action, facts(status), NOW)).toBe(expected);
  });

  it('refuses to approve a request whose start has passed, at the boundary and after', () => {
    expect(judgeBookingAction('approve', facts('pending', { start: NOW }), NOW)).toBe(
      'start_passed',
    );
    expect(judgeBookingAction('approve', facts('pending', { start: NOW - 1 }), NOW)).toBe(
      'start_passed',
    );
    expect(judgeBookingAction('approve', facts('pending', { start: NOW + 1 }), NOW)).toBe('go');
  });

  it('lets the owner decline a passed request and cancel a passed confirmed booking', () => {
    expect(judgeBookingAction('decline', facts('pending', { start: NOW - HOUR }), NOW)).toBe('go');
    expect(judgeBookingAction('cancel', facts('confirmed', { start: NOW - HOUR }), NOW)).toBe('go');
  });

  it('refuses every action on a pending request that waited 48 hours, and not one millisecond earlier', () => {
    const waited = LIMITS.bookingPendingHours * HOUR;
    for (const action of ACTIONS) {
      expect(judgeBookingAction(action, facts('pending', { createdAt: NOW - waited }), NOW)).toBe(
        'expired',
      );
    }
    expect(
      judgeBookingAction('approve', facts('pending', { createdAt: NOW - waited + 1 }), NOW),
    ).toBe('go');
  });

  it('judges expiry before the start time', () => {
    const late = facts('pending', { start: NOW - HOUR, createdAt: NOW - 60 * HOUR });

    expect(judgeBookingAction('approve', late, NOW)).toBe('expired');
  });

  it('knows an expired booking from a waiting one', () => {
    expect(bookingExpired(facts('expired'), NOW)).toBe(true);
    expect(bookingExpired(facts('pending', { createdAt: NOW - 48 * HOUR }), NOW)).toBe(true);
    expect(bookingExpired(facts('pending', { createdAt: NOW - 47 * HOUR }), NOW)).toBe(false);
    expect(bookingExpired(facts('confirmed', { createdAt: NOW - 90 * HOUR }), NOW)).toBe(false);
  });
});

describe('the agenda module of the panel', () => {
  const page = (enabled: boolean) => ({ apps: { booking: { enabled, config: {} } } });

  it('shows to the owner and the team and hides from finance', () => {
    expect(visibleModules(page(true), 'owner')).toEqual(['booking']);
    expect(visibleModules(page(true), 'equipe')).toEqual(['booking']);
    expect(visibleModules(page(true), 'financeiro')).toEqual([]);
  });

  it('hides with the app off unless the site still holds bookings', () => {
    expect(visibleModules(page(false), 'owner')).toEqual([]);
    expect(visibleModules(page(false), 'owner', ['booking'])).toEqual(['booking']);
    expect(visibleModules(page(false), 'financeiro', ['booking'])).toEqual([]);
  });
});

describe('the time zone of the published agenda', () => {
  const page = (timeZone: unknown) => ({
    apps: { booking: { enabled: true, config: { timeZone } } },
  });

  it('reads a zone from the closed list', () => {
    expect(publishedBookingZone(page('America/Sao_Paulo'))).toBe('America/Sao_Paulo');
  });

  it.each([[page('Mars/Base')], [page(5)], [{ apps: {} }], [null], [undefined], ['x']])(
    'knows no zone for %j',
    (published) => {
      expect(publishedBookingZone(published)).toBeUndefined();
    },
  );
});
