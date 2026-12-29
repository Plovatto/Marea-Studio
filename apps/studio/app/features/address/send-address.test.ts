import { afterEach, describe, vi } from 'vitest';
import { itChecksTheAnswer } from '../../lib/answer-kit.ts';
import { sendAddress } from './send-address.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('address answer', () => {
  itChecksTheAnswer(
    () => sendAddress('/x')('nova'),
    [
      [{ slug: 'nova' }, { type: 'changed', slug: 'nova' }],
      [{ slug: 'login' }, { type: 'changed', slug: 'login' }],
    ],
    [{ slug: 5 }, {}, null, 'text', { slug: 'Not Valid!' }],
  );
});
