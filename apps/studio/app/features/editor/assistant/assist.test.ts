import { afterEach, describe, vi } from 'vitest';
import { itChecksTheAnswer } from '../../../lib/answer-kit.ts';
import { sendAssist } from './assist.ts';

const good = {
  calls: [{ name: 'set_text', args: { id: 'a' } }],
  reply: null,
  limited: false,
  talk: null,
  usage: { used: 1, quota: 10 },
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('assist answer', () => {
  itChecksTheAnswer(
    () => sendAssist('/x')({ requestId: 'r', rev: 1, message: 'Mude o titulo' }),
    [[good, { type: 'ok', status: 200, body: good }]],
    [
      {},
      null,
      { ...good, calls: 'x' },
      { ...good, usage: { used: -1, quota: 10 } },
      { ...good, talk: { kind: 'unknown' } },
      { ...good, limited: 'yes' },
    ],
  );
});
