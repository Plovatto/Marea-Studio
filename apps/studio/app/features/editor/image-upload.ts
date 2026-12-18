import type { ErrorCode } from '@marea/i18n';
import { LIMITS } from '@marea/schema';
import { postTo, type Failure } from './publish.ts';

export type ImageUse = 'background' | 'logo';

export type UploadResult = Failure | { type: 'uploaded'; key: string };

export type UploadImage = (file: Blob, use: ImageUse) => Promise<UploadResult>;

type SendImage = (image: Blob) => Promise<UploadResult>;

export const MAX_SOURCE_BYTES = 25 * 1024 * 1024;
export const LONGEST_SIDE = { background: 1920, logo: 512 } as const satisfies Record<
  ImageUse,
  number
>;
const FORMATS = {
  background: ['image/webp', 'image/jpeg'],
  logo: ['image/webp', 'image/png'],
} as const satisfies Record<ImageUse, readonly string[]>;
const QUALITY = 0.85;

const encode = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, type, QUALITY);
  });

async function decode(file: Blob) {
  try {
    return await createImageBitmap(file);
  } catch {
    return undefined;
  }
}

export async function prepareImage(file: Blob, use: ImageUse): Promise<Blob | ErrorCode> {
  if (file.size > MAX_SOURCE_BYTES) return 'image.too_large';
  const bitmap = await decode(file);
  if (!bitmap) return 'image.invalid';
  const scale = Math.min(1, LONGEST_SIDE[use] / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) {
    bitmap.close();
    return 'image.invalid';
  }
  context.imageSmoothingQuality = 'high';
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  for (const type of FORMATS[use]) {
    const blob = await encode(canvas, type);
    if (blob?.type === type && blob.size <= LIMITS.imageBytes) return blob;
  }
  return 'image.too_large';
}

export const sendImage =
  (url: string): SendImage =>
  async (image) => {
    const result = await postTo(url, image, image.type);
    if (result.type !== 'ok') return result;
    try {
      const { key } = await result.response.json<{ key: string }>();
      return { type: 'uploaded', key };
    } catch {
      return { type: 'refused', error: 'error.unexpected' };
    }
  };

export const uploadWith =
  (send: SendImage, prepare = prepareImage): UploadImage =>
  async (file, use) => {
    const prepared = await prepare(file, use);
    return typeof prepared === 'string' ? { type: 'refused', error: prepared } : send(prepared);
  };
