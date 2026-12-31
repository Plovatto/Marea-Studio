import type { ErrorCode } from '@marea/i18n';
import { imageKey, imageName, isPublicImageKey, LIMITS } from '@marea/schema';
import { z } from 'zod';
import { postBody, type PostFailure } from '../../../lib/post-json.ts';

const uploadAnswerSchema = z.object({ key: z.union([imageKey, imageName]) });

export type ImageUse = 'background' | 'compare' | 'logo' | 'free' | 'avatar' | 'share';

type UploadResult = PostFailure | { type: 'uploaded'; key: string };

export type UploadImage = (file: Blob, use: ImageUse) => Promise<UploadResult>;

type SendImage = (image: Blob, smallOf?: string) => Promise<UploadResult>;

type Prepare = (file: Blob, use: ImageUse, limits?: PrepareLimits) => Promise<Blob | ErrorCode>;

interface PrepareLimits {
  side: number;
  maxBytes: number;
  shortest?: boolean;
  types?: readonly string[];
}

const SMALL_USES = new Set<ImageUse>(['background', 'free']);

export const MAX_SOURCE_BYTES = 25 * 1024 * 1024;
export const LONGEST_SIDE = {
  background: LIMITS.smallImageLongSide,
  compare: LIMITS.smallImageLongSide,
  logo: 512,
  free: 1600,
  avatar: 160,
  share: 1200,
} as const satisfies Record<ImageUse, number>;
const FORMATS = {
  background: ['image/webp', 'image/jpeg'],
  compare: ['image/webp', 'image/jpeg'],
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

export async function prepareImage(
  file: Blob,
  use: ImageUse,
  limits: PrepareLimits = { side: LONGEST_SIDE[use], maxBytes: LIMITS.imageBytes },
): Promise<Blob | ErrorCode> {
  if (file.size > MAX_SOURCE_BYTES) return 'image.too_large';
  const bitmap = await decode(file);
  if (!bitmap) return 'image.invalid';
  const longest = Math.max(bitmap.width, bitmap.height);
  const bounded = limits.shortest ? Math.min(bitmap.width, bitmap.height) : longest;
  const scale = Math.min(1, limits.side / bounded, LONGEST_SIDE[use] / longest);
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
  for (const type of limits.types ?? FORMATS[use]) {
    const blob = await encode(canvas, type);
    if (blob?.type === type && blob.size <= limits.maxBytes) return blob;
  }
  return 'image.too_large';
}

export const sendImage =
  (url: string): SendImage =>
  async (image, smallOf) => {
    const target = smallOf === undefined ? url : `${url}?small=${encodeURIComponent(smallOf)}`;
    const result = await postBody(target, image, image.type, uploadAnswerSchema);
    return result.type === 'ok' ? { type: 'uploaded', key: result.body.key } : result;
  };

async function sniffBlob(blob: Blob) {
  const { sniffImage } = await import('../../../sites/image-format.ts');
  return sniffImage(new Uint8Array(await blob.arrayBuffer()));
}

async function photoRefusal(file: Blob): Promise<PostFailure | null> {
  if (file.size > MAX_SOURCE_BYTES) return { type: 'refused', error: 'image.too_large' };
  try {
    return (await sniffBlob(file)) ? null : { type: 'refused', error: 'image.invalid' };
  } catch {
    return { type: 'refused', error: 'error.unexpected', unanswered: true };
  }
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
      if (!skipsFile(refused)) return { keys, failure: refused, capped };
      failure ??= refused;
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

async function alreadySmall(full: Blob, shortest: boolean) {
  const info = await sniffBlob(full);
  if (!info) return false;
  const sides = [info.width, info.height];
  return (shortest ? Math.min(...sides) : Math.max(...sides)) <= LIMITS.smallImageSide;
}

async function sendSmall(
  send: SendImage,
  prepare: Prepare,
  file: Blob,
  use: ImageUse,
  full: Blob,
  key: string,
) {
  const shortest = use === 'background';
  if (await alreadySmall(full, shortest)) return;
  const prepared = await prepare(file, use, {
    side: LIMITS.smallImageSide,
    maxBytes: LIMITS.smallImageBytes,
    shortest,
    types: [full.type],
  });
  if (typeof prepared !== 'string') await send(prepared, key.slice(key.lastIndexOf('/') + 1));
}

export const uploadWith =
  (send: SendImage, prepare: Prepare = prepareImage): UploadImage =>
  async (file, use) => {
    const prepared = await prepare(file, use);
    if (typeof prepared === 'string') return { type: 'refused', error: prepared };
    const result = await send(prepared);
    if (result.type === 'uploaded' && SMALL_USES.has(use) && !isPublicImageKey(result.key)) {
      await sendSmall(send, prepare, file, use, prepared, result.key).catch(() => undefined);
    }
    return result;
  };
