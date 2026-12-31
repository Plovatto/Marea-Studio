import { boxesIn, type Box, type ImageInfo } from './image-format.ts';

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
export const MAX_SCAN_STEPS = 65_536;
const JFIF_BYTES = 18;
const ADOBE_BYTES = 16;
const JPEG_COMMENT = 0xfe;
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
const AVIF_META = new Set(['hdlr', 'pitm', 'iloc', 'iinf', 'iprp', 'iref']);
const AVIF_PROPERTIES = new Set([
  'ispe',
  'pixi',
  'av1C',
  'auxC',
  'colr',
  'pasp',
  'clap',
  'irot',
  'imir',
  'clli',
  'mdcv',
  'a1op',
  'a1lx',
  'lsel',
]);
const WEBP_FRAME_HEADER = 16;
const WEBP_FRAME_KEPT = new Set(['VP8 ', 'VP8L', 'ALPH']);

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
    if (type === 'IEND') return size === 0 ? join(parts) : undefined;
    offset = end;
  }
  return undefined;
}

function fixedSegment(bytes: Uint8Array, offset: number, end: number, total: number) {
  if (end - offset < total) return undefined;
  const segment = bytes.slice(offset, offset + total);
  new DataView(segment.buffer).setUint16(2, total - 2);
  return segment;
}

function keptJpegSegment(bytes: Uint8Array, marker: number, offset: number, end: number) {
  if (marker === JPEG_APP0) {
    const segment = startsWithText(bytes, offset + 4, 'JFIF\0')
      ? fixedSegment(bytes, offset, end, JFIF_BYTES)
      : undefined;
    segment?.fill(0, JFIF_BYTES - 2);
    return segment;
  }
  if (marker === JPEG_APP14) {
    return startsWithText(bytes, offset + 4, 'Adobe')
      ? fixedSegment(bytes, offset, end, ADOBE_BYTES)
      : undefined;
  }
  const dropped = marker === JPEG_COMMENT || (marker >= 0xe0 && marker <= 0xef);
  return dropped ? undefined : bytes.subarray(offset, end);
}

function endOfScan(bytes: Uint8Array, from: number) {
  let offset = from;
  for (let steps = 0; steps < MAX_SCAN_STEPS; steps += 1) {
    const found = bytes.indexOf(MARKER, offset);
    const next = found < 0 ? undefined : bytes[found + 1];
    if (next === undefined) return undefined;
    if (next === 0 || next === MARKER || (next >= 0xd0 && next <= 0xd7)) {
      offset = found + (next === MARKER ? 1 : 2);
    } else {
      return found;
    }
  }
  return undefined;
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
  const kept = keptJpegSegment(bytes, marker, offset, end);
  if (kept) parts.push(kept);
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

interface RiffChunk {
  type: string;
  offset: number;
  size: number;
}

function riffChunks(bytes: Uint8Array, start: number, end: number) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks: RiffChunk[] = [];
  let offset = start;
  while (offset + 8 <= end) {
    const size = view.getUint32(offset + 4, true);
    if (chunks.length >= MAX_CHUNKS || offset + 8 + size > end) return undefined;
    chunks.push({ type: textAt(bytes, offset), offset, size });
    offset += 8 + size + (size % 2);
  }
  return chunks;
}

const riffBytes = (bytes: Uint8Array, chunk: RiffChunk, end: number) =>
  bytes.slice(chunk.offset, Math.min(chunk.offset + 8 + chunk.size + (chunk.size % 2), end));

function riffChunk(type: string, body: Uint8Array) {
  const out = new Uint8Array(8 + body.byteLength + (body.byteLength % 2));
  out.set(new TextEncoder().encode(type));
  new DataView(out.buffer).setUint32(4, body.byteLength, true);
  out.set(body, 8);
  return out;
}

function cleanFrame(bytes: Uint8Array, chunk: RiffChunk) {
  const start = chunk.offset + 8 + WEBP_FRAME_HEADER;
  const end = chunk.offset + 8 + chunk.size;
  const inner = chunk.size >= WEBP_FRAME_HEADER ? riffChunks(bytes, start, end) : undefined;
  if (!inner) return undefined;
  const kept = inner
    .filter((part) => WEBP_FRAME_KEPT.has(part.type))
    .map((part) => riffBytes(bytes, part, end));
  return riffChunk('ANMF', join([bytes.slice(start - WEBP_FRAME_HEADER, start), ...kept]));
}

function cleanWebpChunk(bytes: Uint8Array, chunk: RiffChunk, declared: number) {
  if (chunk.type === 'ANMF') return cleanFrame(bytes, chunk);
  const copy = riffBytes(bytes, chunk, declared);
  if (chunk.type === 'VP8X' && copy.byteLength > 8) {
    copy[8] = (copy[8] ?? 0) & ~(WEBP_ICC_FLAG | WEBP_EXIF_FLAG | WEBP_XMP_FLAG);
  }
  return copy;
}

function cleanWebp(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const declared = Math.min(bytes.byteLength, view.getUint32(4, true) + 8);
  const chunks = riffChunks(bytes, 12, declared)?.filter((chunk) => WEBP_KEPT.has(chunk.type));
  if (!chunks || chunks.length === 0) return undefined;
  const cleaned = chunks.map((chunk) => cleanWebpChunk(bytes, chunk, declared));
  const parts = cleaned.filter((part) => part !== undefined);
  if (parts.length !== cleaned.length) return undefined;
  const body = join(parts);
  const out = new Uint8Array(12 + body.byteLength);
  out.set(bytes.subarray(0, 4));
  new DataView(out.buffer).setUint32(4, body.byteLength + 4, true);
  out.set(bytes.subarray(8, 12), 8);
  out.set(body, 12);
  return out;
}

const countOf = (boxes: readonly Box[], type: string) =>
  boxes.filter((box) => box.type === type).length;

const onlyOne = (boxes: readonly Box[], type: string) =>
  countOf(boxes, type) === 1 ? boxes.find((box) => box.type === type) : undefined;

function itemsArePlain(view: DataView, bytes: Uint8Array, iinf: Box) {
  const skip = 4 + (view.getUint8(iinf.start) === 0 ? 2 : 4);
  const entries = boxesIn(view, iinf.start + skip, iinf.end);
  return (
    entries !== undefined &&
    entries.length > 0 &&
    entries.every((entry) => {
      const version = view.getUint8(entry.start);
      const typeAt = entry.start + 4 + (version === 2 ? 4 : 6);
      return (
        (version === 2 || version === 3) &&
        entry.end === typeAt + 5 &&
        AVIF_ITEMS.has(textAt(bytes, typeAt))
      );
    })
  );
}

const isPlainProperty = (bytes: Uint8Array, box: Box) =>
  AVIF_PROPERTIES.has(box.type) &&
  (box.type !== 'colr' || (box.end - box.start >= 4 && textAt(bytes, box.start) === 'nclx'));

function propertiesArePlain(view: DataView, bytes: Uint8Array, iprp: Box) {
  const parts = boxesIn(view, iprp.start, iprp.end);
  const ipco = parts ? onlyOne(parts, 'ipco') : undefined;
  if (!parts || !ipco || !parts.every((box) => box.type === 'ipco' || box.type === 'ipma')) {
    return false;
  }
  const properties = boxesIn(view, ipco.start, ipco.end);
  return properties?.every((box) => isPlainProperty(bytes, box)) === true;
}

function metaIsPlain(view: DataView, bytes: Uint8Array, meta: Box) {
  const children = boxesIn(view, meta.start + 4, meta.end);
  const iinf = children ? onlyOne(children, 'iinf') : undefined;
  const iprp = children ? onlyOne(children, 'iprp') : undefined;
  return (
    children !== undefined &&
    children.every((box) => AVIF_META.has(box.type)) &&
    iinf !== undefined &&
    iprp !== undefined &&
    itemsArePlain(view, bytes, iinf) &&
    propertiesArePlain(view, bytes, iprp)
  );
}

function avifIsPlain(view: DataView, bytes: Uint8Array) {
  const top = boxesIn(view, 0, view.byteLength);
  const meta = top ? onlyOne(top, 'meta') : undefined;
  return (
    top !== undefined &&
    top[0]?.type === 'ftyp' &&
    countOf(top, 'ftyp') === 1 &&
    meta !== undefined &&
    top.every((box) => AVIF_TOP.has(box.type) && (box.type !== 'free' || box.start === box.end)) &&
    top.every((box) => box.type !== 'skip' || box.start === box.end) &&
    metaIsPlain(view, bytes, meta)
  );
}

function cleanAvif(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  try {
    return avifIsPlain(view, bytes) ? bytes : undefined;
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
