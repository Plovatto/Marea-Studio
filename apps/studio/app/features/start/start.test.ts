import { afterEach, describe, vi } from 'vitest';
import { itChecksTheAnswer } from '../../lib/answer-kit.ts';
import { newRequestId, sendStart } from './start.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('start answer', () => {
  itChecksTheAnswer(
    () => sendStart('/x')(newRequestId(), 'A bakery', false, { goals: [], vibe: undefined }),
    [[{ siteId: 's1' }, { type: 'created' }]],
    [{ siteId: 5 }, {}, null, { siteId: '' }],
  );
});
