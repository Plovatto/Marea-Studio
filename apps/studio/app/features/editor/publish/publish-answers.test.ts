import { afterEach, describe, vi } from 'vitest';
import { itChecksTheAnswer } from '../../../lib/answer-kit.ts';
import { sendDelete, sendPublish, sendUnpublish } from './publish.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('publish answer', () => {
  itChecksTheAnswer(
    () => sendPublish('/x')(1),
    [[{ published: true }, { type: 'published' }]],
    [{}, null, { published: false }, { published: 'yes' }],
  );
});

describe('unpublish answer', () => {
  itChecksTheAnswer(
    () => sendUnpublish('/x')(),
    [[{ unpublished: true }, { type: 'unpublished' }]],
    [{}, null, { unpublished: false }, { unpublished: 'yes' }],
  );
});

describe('delete answer', () => {
  itChecksTheAnswer(
    () => sendDelete('/x')('shop', false),
    [[{ deleted: true }, { type: 'deleted' }]],
    [{}, null, { deleted: 'yes' }],
  );
});
