import type { IMAGE_FORMATS } from '@marea/schema';

export interface ImageInfo {
  format: (typeof IMAGE_FORMATS)[number];
  width: number;
  height: number;
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const VP8_START = [0x9d, 0x01, 0x2a];
const VP8L_SIGNATURE = 0x2f;
const JPEG_START = [0xff, 0xd8];
const JPEG_FRAMES = new Set([
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
]);
const JPEG_STOPS = new Set([0xd9, 0xda]);
const MARKER = 0xff;
export const MAX_JPEG_MARKERS = 256;
const FOURTEEN_BITS = 0x3fff;

const has = (view: DataView, offset: number, expected: readonly number[]) =>
  expected.every((byte, index) => view.getUint8(offset + index) === byte);

const hasText = (view: DataView, offset: number, text: string) =>
  has(
    view,
    offset,
    Array.from({ length: text.length }, (_, index) => text.charCodeAt(index)),
  );

const uint24 = (view: DataView, offset: number) =>
  view.getUint16(offset, true) + view.getUint8(offset + 2) * 0x10000;

function png(view: DataView): ImageInfo | undefined {
  if (!has(view, 0, PNG_SIGNATURE) || !hasText(view, 12, 'IHDR')) return undefined;
  return { format: 'png', width: view.getUint32(16), height: view.getUint32(20) };
}

function jpeg(view: DataView): ImageInfo | undefined {
  if (!has(view, 0, JPEG_START)) return undefined;
  let offset = 2;
  for (let seen = 0; seen < MAX_JPEG_MARKERS && offset + 9 <= view.byteLength; seen += 1) {
    if (view.getUint8(offset) !== MARKER) return undefined;
    const marker = view.getUint8(offset + 1);
    if (marker === MARKER) {
      offset += 1;
    } else if (JPEG_FRAMES.has(marker)) {
      return {
        format: 'jpg',
        height: view.getUint16(offset + 5),
        width: view.getUint16(offset + 7),
      };
    } else if (JPEG_STOPS.has(marker)) {
      return undefined;
    } else {
      offset += 2 + view.getUint16(offset + 2);
    }
  }
  return undefined;
}

function webp(view: DataView): ImageInfo | undefined {
  if (!hasText(view, 0, 'RIFF') || !hasText(view, 8, 'WEBP')) return undefined;
  if (hasText(view, 12, 'VP8 ') && has(view, 23, VP8_START)) {
    return {
      format: 'webp',
      width: view.getUint16(26, true) & FOURTEEN_BITS,
      height: view.getUint16(28, true) & FOURTEEN_BITS,
    };
  }
  if (hasText(view, 12, 'VP8L') && view.getUint8(20) === VP8L_SIGNATURE) {
    const bits = view.getUint32(21, true);
    return {
      format: 'webp',
      width: (bits & FOURTEEN_BITS) + 1,
      height: ((bits >>> 14) & FOURTEEN_BITS) + 1,
    };
  }
  if (hasText(view, 12, 'VP8X')) {
    return { format: 'webp', width: uint24(view, 24) + 1, height: uint24(view, 27) + 1 };
  }
  return undefined;
}

export function sniffImage(bytes: Uint8Array): ImageInfo | undefined {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  try {
    return png(view) ?? jpeg(view) ?? webp(view);
  } catch {
    return undefined;
  }
}
