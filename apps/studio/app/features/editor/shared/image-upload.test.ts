import { FREE_IMAGE_WIDTH } from '@marea/blocks/image-src';
import { LIMITS } from '@marea/schema';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  LONGEST_SIDE,
  MAX_SOURCE_BYTES,
  prepareImage,
  sendImage,
  uploadWith,
} from './image-upload.ts';
import { png } from '../../../../test/images.ts';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const sized = (size: number, type: string) => new Blob([new Uint8Array(size)], { type });

function fakeBrowser(width: number, height: number, written: (type: string) => Blob | null) {
  const draws: number[][] = [];
  const order: string[] = [];
  const bitmap = { width, height, close: vi.fn() };
  const decode = vi.fn(() => Promise.resolve(bitmap));
  vi.stubGlobal('createImageBitmap', decode);
  const fills: unknown[][] = [];
  const context = {
    imageSmoothingQuality: 'low',
    fillStyle: '',
    fillRect: (...args: unknown[]) => {
      order.push('fill');
      fills.push([context.fillStyle, ...args]);
    },
    drawImage: (...args: unknown[]) => {
      order.push('draw');
      draws.push(args.slice(3).map(Number));
    },
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback, type) => {
    callback(written(type ?? ''));
  });
  return { draws, bitmap, decode, fills, order };
}

const photo = new File(['x'], 'foto.heic', { type: 'image/heic' });

describe('prepareImage', () => {
  it('paints white under a share image before drawing it and writes JPEG first', async () => {
    const types: string[] = [];
    const { draws, fills, order } = fakeBrowser(3000, 1500, (type) => {
      types.push(type);
      return sized(10, type);
    });

    const prepared = await prepareImage(photo, 'share');

    expect(draws).toEqual([[LONGEST_SIDE.share, LONGEST_SIDE.share / 2]]);
    expect(fills).toEqual([['#ffffff', 0, 0, LONGEST_SIDE.share, LONGEST_SIDE.share / 2]]);
    expect(order).toEqual(['fill', 'draw']);
    expect(types).toEqual(['image/jpeg']);
    expect((prepared as Blob).type).toBe('image/jpeg');
  });

  it('falls back to WebP for a share image when JPEG is not available', async () => {
    const types: string[] = [];
    fakeBrowser(800, 400, (type) => {
      types.push(type);
      return type === 'image/webp' ? sized(10, type) : null;
    });

    const prepared = await prepareImage(photo, 'share');

    expect(types).toEqual(['image/jpeg', 'image/webp']);
    expect((prepared as Blob).type).toBe('image/webp');
  });

  it.each(['background', 'logo', 'free', 'avatar'] as const)(
    'does not paint a backdrop under a %s image',
    async (use) => {
      const { fills } = fakeBrowser(400, 400, (type) => sized(10, type));

      await prepareImage(photo, use);

      expect(fills).toEqual([]);
    },
  );

  it('shrinks a wide photo to the longest side and writes WebP', async () => {
    const { draws, bitmap } = fakeBrowser(4000, 2000, (type) => sized(10, type));

    const prepared = await prepareImage(photo, 'background');

    expect(draws).toEqual([[LONGEST_SIDE.background, LONGEST_SIDE.background / 2]]);
    expect(prepared).toBeInstanceOf(Blob);
    expect((prepared as Blob).type).toBe('image/webp');
    expect(bitmap.close).toHaveBeenCalled();
  });

  it('keeps an avatar small and never larger than its side', async () => {
    const wide = fakeBrowser(4000, 1000, (type) => sized(10, type));
    await prepareImage(photo, 'avatar');
    expect(wide.draws).toEqual([[LONGEST_SIDE.avatar, LONGEST_SIDE.avatar / 4]]);

    const tiny = fakeBrowser(100, 80, (type) => sized(10, type));
    await prepareImage(photo, 'avatar');
    expect(tiny.draws).toEqual([[100, 80]]);
  });

  it('never enlarges a small image and keeps a logo small', async () => {
    const small = fakeBrowser(300, 200, (type) => sized(10, type));
    await prepareImage(photo, 'background');
    expect(small.draws).toEqual([[300, 200]]);

    const tall = fakeBrowser(1000, 4000, (type) => sized(10, type));
    await prepareImage(photo, 'logo');
    expect(tall.draws).toEqual([[LONGEST_SIDE.logo / 4, LONGEST_SIDE.logo]]);
  });

  it.each([
    ['background', 'image/jpeg'],
    ['logo', 'image/png'],
    ['avatar', 'image/jpeg'],
  ] as const)('falls back for a %s to %s when the browser cannot write WebP', async (use, type) => {
    fakeBrowser(800, 600, (asked) => sized(10, asked === 'image/webp' ? 'image/png' : asked));

    const prepared = await prepareImage(photo, use);

    expect((prepared as Blob).type).toBe(type);
  });

  it('keeps a free image up to its own side and falls back to PNG, then JPEG, when WebP is unsupported', async () => {
    const wide = fakeBrowser(3200, 1600, (asked) =>
      sized(
        asked === 'image/png' ? LIMITS.imageBytes + 1 : 10,
        asked === 'image/webp' ? 'image/png' : asked,
      ),
    );

    const prepared = await prepareImage(photo, 'free');

    expect(wide.draws).toEqual([[LONGEST_SIDE.free, LONGEST_SIDE.free / 2]]);
    expect((prepared as Blob).type).toBe('image/jpeg');
  });

  it('refuses a file the browser cannot read', async () => {
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(() => Promise.reject(new Error('broken'))),
    );

    await expect(prepareImage(photo, 'background')).resolves.toBe('image.invalid');
  });

  it('refuses a huge file before reading it', async () => {
    const { decode } = fakeBrowser(10, 10, (type) => sized(10, type));
    const huge = new File([], 'huge.jpg');
    Object.defineProperty(huge, 'size', { value: MAX_SOURCE_BYTES + 1 });

    await expect(prepareImage(huge, 'background')).resolves.toBe('image.too_large');
    expect(decode).not.toHaveBeenCalled();
  });

  it('refuses when every format is over the upload limit', async () => {
    fakeBrowser(1920, 1080, (type) => sized(LIMITS.imageBytes + 1, type));

    await expect(prepareImage(photo, 'background')).resolves.toBe('image.too_large');
  });
});

const answer = (status: number, body: object) => new Response(JSON.stringify(body), { status });

describe('sending an image', () => {
  const image = sized(10, 'image/webp');

  it('posts the bytes with their type and returns the stored key', async () => {
    const key = 'sites/site-1/img/abcdefghij12.webp';
    const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValue(answer(201, { key }));

    await expect(sendImage('/editar/x/imagens')(image)).resolves.toEqual({ type: 'uploaded', key });

    const init = fetcher.mock.calls[0]?.[1];
    expect(init?.method).toBe('POST');
    expect(init?.body).toBe(image);
    expect(init?.headers).toEqual({ 'content-type': 'image/webp' });
  });

  it('passes the error code of a refusal', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      answer(409, { error: 'image.limit_reached', params: { max: 40 } }),
    );

    await expect(sendImage('/editar/x/imagens')(image)).resolves.toEqual({
      type: 'refused',
      error: 'image.limit_reached',
      params: { max: 40 },
    });
  });

  it('sends only what the browser prepared', async () => {
    const send = vi.fn(() => Promise.resolve({ type: 'uploaded' as const, key: 'k' }));

    const refused = await uploadWith(send, () => Promise.resolve('image.invalid'))(photo, 'logo');
    const sent = await uploadWith(send, () => Promise.resolve(image))(photo, 'logo');

    expect(refused).toEqual({ type: 'refused', error: 'image.invalid' });
    expect(sent).toEqual({ type: 'uploaded', key: 'k' });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(image);
  });

  it('sends a small copy of a background or a free image after the full one', async () => {
    const small = new Blob(['s'], { type: 'image/webp' });
    const send = vi.fn<
      (image: Blob, smallOf?: string) => Promise<{ type: 'uploaded'; key: string }>
    >(() => Promise.resolve({ type: 'uploaded', key: 'sites/s1/img/abcdefghij12.webp' }));
    const prepare = vi.fn((_file: Blob, _use: string, limits?: { side: number }) =>
      Promise.resolve(limits ? small : image),
    );

    const result = await uploadWith(send, prepare)(photo, 'background');

    expect(result).toEqual({ type: 'uploaded', key: 'sites/s1/img/abcdefghij12.webp' });
    expect(prepare).toHaveBeenNthCalledWith(2, photo, 'background', {
      side: LIMITS.smallImageSide,
      maxBytes: LIMITS.smallImageBytes,
      shortest: true,
      types: ['image/webp'],
    });
    expect(send).toHaveBeenNthCalledWith(1, image);
    expect(send).toHaveBeenNthCalledWith(2, small, 'abcdefghij12.webp');
  });

  it('sends no small copy after a public upload', async () => {
    const send = vi.fn(() =>
      Promise.resolve({
        type: 'uploaded' as const,
        key: 'sites/s1/pub/0123456789abcdef01234567.webp',
      }),
    );

    await uploadWith(send, () => Promise.resolve(image))(photo, 'background');

    expect(send).toHaveBeenCalledTimes(1);
  });

  it('sends no small copy for a logo, an avatar or a share image', async () => {
    const send = vi.fn(() => Promise.resolve({ type: 'uploaded' as const, key: 'k' }));

    for (const use of ['logo', 'avatar', 'share'] as const) {
      await uploadWith(send, () => Promise.resolve(image))(photo, use);
    }

    expect(send).toHaveBeenCalledTimes(3);
  });

  it('keeps the full upload when the small copy cannot be made or sent', async () => {
    const failing = vi.fn((_image: Blob, smallOf?: string) =>
      Promise.resolve(
        smallOf === undefined
          ? { type: 'uploaded' as const, key: 'sites/s1/img/abcdefghij12.webp' }
          : { type: 'refused' as const, error: 'image.storage_full' as const },
      ),
    );

    const refusedCopy = await uploadWith(failing, () => Promise.resolve(image))(photo, 'free');
    const unreadable = await uploadWith(failing, (_file, _use, limits) =>
      Promise.resolve(limits ? 'image.invalid' : image),
    )(photo, 'free');

    expect(refusedCopy.type).toBe('uploaded');
    expect(unreadable.type).toBe('uploaded');
  });

  it('does not send a small copy when the full upload failed', async () => {
    const send = vi.fn(() =>
      Promise.resolve({ type: 'refused' as const, error: 'image.limit_reached' as const }),
    );

    const result = await uploadWith(send, () => Promise.resolve(image))(photo, 'free');

    expect(result.type).toBe('refused');
    expect(send).toHaveBeenCalledTimes(1);
  });

  const smallLimits = { side: LIMITS.smallImageSide, maxBytes: LIMITS.smallImageBytes };

  it('prepares a small free copy within the longest side', async () => {
    const { draws } = fakeBrowser(3000, 1500, (type) => sized(10, type));

    await prepareImage(photo, 'free', smallLimits);

    expect(draws).toEqual([[LIMITS.smallImageSide, LIMITS.smallImageSide / 2]]);
  });

  it.each([
    ['landscape', 1920, 1080, [1472, 828]],
    ['portrait', 1080, 1920, [828, 1472]],
    ['already at the boundary', 1472, 828, [1472, 828]],
    ['wider than the full side allows', 5000, 900, [1920, 346]],
    ['smaller than the boundary', 600, 400, [600, 400]],
  ])('bounds the shortest side of a %s background copy', async (_name, width, height, expected) => {
    const { draws } = fakeBrowser(width, height, (type) => sized(10, type));

    await prepareImage(photo, 'background', { ...smallLimits, shortest: true });

    expect(draws).toEqual([expected]);
  });

  it('writes the small copy only in the requested formats', async () => {
    const types: string[] = [];
    fakeBrowser(3000, 1500, (type) => {
      types.push(type);
      return sized(10, type);
    });

    await prepareImage(photo, 'free', { ...smallLimits, types: ['image/png'] });

    expect(types).toEqual(['image/png']);
  });

  it('sends no small copy when the full image is already within the small side', async () => {
    const send = vi.fn(() => Promise.resolve({ type: 'uploaded' as const, key: 'k' }));
    const prepare = vi.fn(() => Promise.resolve(new Blob([png(828, 1472)], { type: 'image/png' })));
    const fits = vi.fn(() => Promise.resolve(new Blob([png(1472, 828)], { type: 'image/png' })));

    await uploadWith(send, prepare)(photo, 'background');
    await uploadWith(send, fits)(photo, 'background');

    expect(send).toHaveBeenCalledTimes(2);
  });

  it('sends no small copy of a free image whose longest side is already small', async () => {
    const send = vi.fn(() => Promise.resolve({ type: 'uploaded' as const, key: 'k' }));
    const tiny = () => Promise.resolve(new Blob([png(828, 400)], { type: 'image/png' }));
    const tall = () => Promise.resolve(new Blob([png(400, 829)], { type: 'image/png' }));

    await uploadWith(send, tiny)(photo, 'free');
    await uploadWith(send, tall)(photo, 'free');

    expect(send).toHaveBeenCalledTimes(3);
  });

  it('sends no small copy of a before and after photo', async () => {
    const send = vi.fn(() => Promise.resolve({ type: 'uploaded' as const, key: 'k' }));

    await uploadWith(send, () => Promise.resolve(image))(photo, 'compare');

    expect(send).toHaveBeenCalledTimes(1);
  });

  it('keeps the free image width of the page equal to the free upload side', () => {
    expect(FREE_IMAGE_WIDTH).toBe(LONGEST_SIDE.free);
  });

  it('refuses a small copy over the small byte limit', async () => {
    fakeBrowser(3000, 1500, (type) => sized(LIMITS.smallImageBytes + 1, type));

    const prepared = await prepareImage(photo, 'background', {
      side: LIMITS.smallImageSide,
      maxBytes: LIMITS.smallImageBytes,
    });

    expect(prepared).toBe('image.too_large');
  });

  it('posts the small copy with the name of its original in the query', async () => {
    const fetcher = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(answer(201, { key: 'abcdefghij12.webp' }));

    await sendImage('/editar/s1/imagens')(image, 'abcdefghij12.webp');

    expect(fetcher.mock.calls[0]?.[0]).toBe('/editar/s1/imagens?small=abcdefghij12.webp');
  });
});
