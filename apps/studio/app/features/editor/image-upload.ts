import type { ErrorCode } from '@marea/i18n';
import { LIMITS } from '@marea/schema';
import { postBody, type PostFailure } from '../../lib/post-json.ts';
import { sniffImage } from '../../sites/image-format.ts';

export type ImageUse = 'background' | 'logo' | 'free' | 'avatar' | 'share';

type UploadResult = PostFailure | { type: 'uploaded'; key: string };

export type UploadImage = (file: Blob, use: ImageUse) => Promise<UploadResult>;

type SendImage = (image: Blob) => Promise<UploadResult>;

export const MAX_SOURCE_BYTES = 25 * 1024 * 1024;
export const LONGEST_SIDE = {
  background: 1920,
  logo: 512,
  free: 1600,
  avatar: 160,
  share: 1200,
} as const satisfies Record<ImageUse, number>;
const FORMATS = {
  background: ['image/webp', 'image/jpeg'],
  logo: ['image/webp', 'image/png'],
  free: ['image/webp', 'image/png', 'image/jpeg'],
  avatar: ['image/webp', 'image/jpeg'],
  share: ['image/jpeg', 'image/webp'],
} as const satisfies Record<ImageUse, readonly string[]>;
const QUALITY = 0.85;
const BACKDROP: Partial<Record<ImageUse, string>> = { share: '#ffffff' };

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
  const backdrop = BACKDROP[use];
  if (backdrop !== undefined) {
    context.fillStyle = backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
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
    const result = await postBody<{ key: string }>(url, image, image.type);
    return result.type === 'ok' ? { type: 'uploaded', key: result.body.key } : result;
  };

async function photoRefusal(file: Blob): Promise<ErrorCode | null> {
  if (file.size > MAX_SOURCE_BYTES) return 'image.too_large';
  return sniffImage(new Uint8Array(await file.arrayBuffer())) ? null : 'image.invalid';
}

const PER_FILE = new Set<ErrorCode>(['image.invalid', 'image.too_large']);

const skipsFile = (result: PostFailure) => result.type === 'refused' && PER_FILE.has(result.error);

export async function uploadPhotos(files: readonly Blob[], room: number, upload: UploadImage) {
  const keys: string[] = [];
  let failure: PostFailure | undefined;
  let capped = false;
  for (const file of files) {
    const refused = await photoRefusal(file);
    if (refused) {
      failure ??= { type: 'refused', error: refused };
      continue;
    }
    if (keys.length >= room) {
      capped = true;
      break;
    }
    const result = await upload(file, 'free');
    if (result.type === 'uploaded') {
      keys.push(result.key);
      continue;
    }
    if (!skipsFile(result)) return { keys, failure: result, capped };
    failure ??= result;
  }
  return { keys, failure, capped };
}

export const uploadWith =
  (send: SendImage, prepare = prepareImage): UploadImage =>
  async (file, use) => {
    const prepared = await prepare(file, use);
    return typeof prepared === 'string' ? { type: 'refused', error: prepared } : send(prepared);
  };
