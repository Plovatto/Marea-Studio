import { afterEach, describe, vi } from 'vitest';
import { itChecksTheAnswer } from '../../../lib/answer-kit.ts';
import { sendImage } from './image-upload.ts';

const FULL_KEY = 'sites/s1/img/abcdefghij12.webp';
const photo = new Blob([new Uint8Array(4)], { type: 'image/webp' });

afterEach(() => {
  vi.restoreAllMocks();
});

describe('image answer', () => {
  itChecksTheAnswer(
    () => sendImage('/x')(photo),
    [
      [{ key: 'abcdefghij12.webp' }, { type: 'uploaded', key: 'abcdefghij12.webp' }],
      [{ key: FULL_KEY }, { type: 'uploaded', key: FULL_KEY }],
    ],
    [{ key: 5 }, {}, null, { key: '' }, { key: 'x' }],
  );
});
