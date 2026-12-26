import { boxesIn, type ImageInfo } from './image-format.ts';

const PNG_SIGNATURE_LENGTH = 8;
const PNG_KEPT = new Set([
  'IHDR',
  'PLTE',
  'IDAT',
  'IEND',
  'tRNS',
  'gAMA',
  'cHRM',
  'sRGB',
  'sBIT',
  'acTL',
  'fcTL',
  'fdAT',
]);
const PNG_CHUNK_OVERHEAD = 12;
const MAX_CHUNKS = 4096;
const MAX_SEGMENTS = 4096;
const MARKER = 0xff;
const JPEG_EOI = 0xd9;
const JPEG_SOS = 0xda;
const JPEG_APP0 = 0xe0;
const JPEG_APP14 = 0xee;
const isStandalone = (marker: number) => marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7);
const WEBP_KEPT = new Set(['VP8 ', 'VP8L', 'VP8X', 'ALPH', 'ANIM', 'ANMF']);
const WEBP_ICC_FLAG = 0x20;
const WEBP_EXIF_FLAG = 0x08;
const WEBP_XMP_FLAG = 0x04;
const AVIF_TOP = new Set(['ftyp', 'meta', 'mdat', 'free', 'skip']);
const AVIF_ITEMS = new Set(['av01', 'grid', 'iovl', 'iden']);

function join(parts: readonly Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.byteLength, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.byteLength;
  }
  return out;
}

const textAt = (bytes: Uint8Array, offset: number, length = 4) =>
  String.fromCharCode(...bytes.subarray(offset, offset + length));

const startsWithText = (bytes: Uint8Array, offset: number, text: string) =>
  textAt(bytes, offset, text.length) === text;

function cleanPng(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const parts = [bytes.subarray(0, PNG_SIGNATURE_LENGTH)];
  let offset = PNG_SIGNATURE_LENGTH;
  for (let seen = 0; seen < MAX_CHUNKS; seen += 1) {
    if (offset + PNG_CHUNK_OVERHEAD > bytes.byteLength) return undefined;
    const size = view.getUint32(offset);
    const end = offset + PNG_CHUNK_OVERHEAD + size;
    if (end > bytes.byteLength) return undefined;
    const type = textAt(bytes, offset + 4);
    if (PNG_KEPT.has(type)) parts.push(bytes.subarray(offset, end));
    if (type === 'IEND') return join(parts);
    offset = end;
  }
  return undefined;
}

function keepsJpegSegment(bytes: Uint8Array, marker: number, offset: number) {
  if (marker === JPEG_APP0) return startsWithText(bytes, offset + 4, 'JFIF\0');
  if (marker === JPEG_APP14) return startsWithText(bytes, offset + 4, 'Adobe');
  return marker < 0xe0 || marker > 0xef ? marker !== 0xfe : false;
}

function endOfScan(bytes: Uint8Array, from: number) {
  let offset = from;
  for (;;) {
    const found = bytes.indexOf(MARKER, offset);
    const next = found < 0 ? undefined : bytes[found + 1];
    if (next === undefined) return undefined;
    if (next === 0 || next === MARKER || (next >= 0xd0 && next <= 0xd7)) {
      offset = found + (next === MARKER ? 1 : 2);
    } else {
      return found;
    }
  }
}

function segmentEnd(view: DataView, offset: number) {
  if (offset + 4 > view.byteLength) return undefined;
  const length = view.getUint16(offset + 2);
  const end = offset + 2 + length;
  return length < 2 || end > view.byteLength ? undefined : end;
}

function markerAt(bytes: Uint8Array, offset: number) {
  return bytes[offset] === MARKER ? bytes[offset + 1] : undefined;
}

function takeScan(bytes: Uint8Array, parts: Uint8Array[], from: number) {
  const next = endOfScan(bytes, from);
  if (next !== undefined) parts.push(bytes.subarray(from, next));
  return next;
}

function copySegment(bytes: Uint8Array, parts: Uint8Array[], offset: number, marker: number) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = segmentEnd(view, offset);
  if (end === undefined) return undefined;
  if (keepsJpegSegment(bytes, marker, offset)) parts.push(bytes.subarray(offset, end));
  return marker === JPEG_SOS ? takeScan(bytes, parts, end) : end;
}

function cleanJpeg(bytes: Uint8Array) {
  const parts = [bytes.subarray(0, 2)];
  let offset = 2;
  for (let seen = 0; seen < MAX_SEGMENTS; seen += 1) {
    const marker = markerAt(bytes, offset);
    if (marker === undefined) return undefined;
    if (marker === MARKER) {
      offset += 1;
      continue;
    }
    if (marker === JPEG_EOI) return join([...parts, bytes.subarray(offset, offset + 2)]);
    if (isStandalone(marker)) {
      parts.push(bytes.subarray(offset, offset + 2));
      offset += 2;
      continue;
    }
    const next = copySegment(bytes, parts, offset, marker);
    if (next === undefined) return undefined;
    offset = next;
  }
  return undefined;
}

function cleanWebp(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const parts: Uint8Array[] = [];
  const declared = Math.min(bytes.byteLength, view.getUint32(4, true) + 8);
  let offset = 12;
  for (let seen = 0; seen < MAX_CHUNKS && offset + 8 <= declared; seen += 1) {
    const type = textAt(bytes, offset);
    const size = view.getUint32(offset + 4, true);
    const end = offset + 8 + size + (size % 2);
    if (offset + 8 + size > declared) return undefined;
    if (WEBP_KEPT.has(type)) {
      const chunk = bytes.slice(offset, Math.min(end, declared));
      if (type === 'VP8X' && chunk.byteLength > 8) {
        chunk[8] = (chunk[8] ?? 0) & ~(WEBP_ICC_FLAG | WEBP_EXIF_FLAG | WEBP_XMP_FLAG);
      }
      parts.push(chunk);
    }
    offset = end;
  }
  if (parts.length === 0) return undefined;
  const body = join(parts);
  const out = new Uint8Array(12 + body.byteLength);
  out.set(bytes.subarray(0, 4));
  new DataView(out.buffer).setUint32(4, body.byteLength + 4, true);
  out.set(bytes.subarray(8, 12), 8);
  out.set(body, 12);
  return out;
}

function avifItemsAreImages(view: DataView, bytes: Uint8Array) {
  const top = boxesIn(view, 0, view.byteLength);
  if (!top?.every((box) => AVIF_TOP.has(box.type))) return false;
  const meta = top.find((box) => box.type === 'meta');
  const inside = meta ? boxesIn(view, meta.start + 4, meta.end) : undefined;
  const iinf = inside?.find((box) => box.type === 'iinf');
  if (!iinf) return true;
  const skip = 4 + (view.getUint8(iinf.start) === 0 ? 2 : 4);
  const entries = boxesIn(view, iinf.start + skip, iinf.end);
  return (
    entries?.every((entry) => {
      const version = view.getUint8(entry.start);
      const typeAt = entry.start + 4 + (version === 2 ? 4 : 6);
      return version >= 2 && AVIF_ITEMS.has(textAt(bytes, typeAt));
    }) ?? false
  );
}

function cleanAvif(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  try {
    return avifItemsAreImages(view, bytes) ? bytes : undefined;
  } catch {
    return undefined;
  }
}

export function cleanImage(bytes: Uint8Array, format: ImageInfo['format']) {
  try {
    if (format === 'png') return cleanPng(bytes);
    if (format === 'jpg') return cleanJpeg(bytes);
    if (format === 'webp') return cleanWebp(bytes);
    return cleanAvif(bytes);
  } catch {
    return undefined;
  }
}
