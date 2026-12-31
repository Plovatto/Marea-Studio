import { describe, expect, it, vi } from 'vitest';
import { uploadPhotos, uploadWith } from './image-upload.ts';

vi.mock('../../../sites/image-format.ts', () => {
  throw new Error('chunk failed to load');
});

const photo = new Blob(['p'], { type: 'image/png' });
const prepared = new Blob(['x'], { type: 'image/webp' });

describe('when the image sniffer chunk cannot load', () => {
  it('stops the batch with a failure and keeps the keys already uploaded', async () => {
    const upload = vi.fn(() => Promise.resolve({ type: 'uploaded' as const, key: 'k' }));

    const result = await uploadPhotos([photo, photo], 5, upload);

    expect(result.keys).toEqual([]);
    expect(result.failure).toEqual({
      type: 'refused',
      error: 'error.unexpected',
      unanswered: true,
    });
    expect(upload).not.toHaveBeenCalled();
  });

  it('still returns the stored key when the small copy cannot be checked', async () => {
    const key = 'sites/s1/img/abcdefghij12.webp';
    const send = vi.fn(() => Promise.resolve({ type: 'uploaded' as const, key }));

    const result = await uploadWith(send, () => Promise.resolve(prepared))(photo, 'background');

    expect(result).toEqual({ type: 'uploaded', key });
    expect(send).toHaveBeenCalledTimes(1);
  });
});
