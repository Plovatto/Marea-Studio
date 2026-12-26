export const ascii = (text: string) =>
  Array.from({ length: text.length }, (_, index) => text.charCodeAt(index));
const u16be = (value: number) => [value >> 8, value & 0xff];
const u16le = (value: number) => [value & 0xff, value >> 8];
const u24le = (value: number) => [value & 0xff, (value >> 8) & 0xff, value >> 16];
const u32be = (value: number) => [...u16be(value >>> 16), ...u16be(value & 0xffff)];
const u32le = (value: number) => [...u16le(value & 0xffff), ...u16le(value >>> 16)];

const riff = (chunk: number[]) => [
  ...ascii('RIFF'),
  ...u32le(chunk.length + 4),
  ...ascii('WEBP'),
  ...chunk,
];

const chunk = (type: string, data: number[]) => [
  ...u32be(data.length),
  ...ascii(type),
  ...data,
  0,
  0,
  0,
  0,
];

export const pngChunk = chunk;

export const png = (width: number, height: number, extra: number[] = []) =>
  new Uint8Array([
    0x89,
    0x50,
    0x4e,
    0x47,
    0x0d,
    0x0a,
    0x1a,
    0x0a,
    ...chunk('IHDR', [...u32be(width), ...u32be(height), 8, 6, 0, 0, 0]),
    ...extra,
    ...chunk('IEND', []),
  ]);

export const jpegSegment = (marker: number, data: number[]) => [
  0xff,
  marker,
  ...u16be(data.length + 2),
  ...data,
];

const JFIF = jpegSegment(0xe0, [...ascii('JFIF'), 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]);

export const jpeg = (width: number, height: number, extra: number[] = [], scan: number[] = []) =>
  new Uint8Array([
    0xff,
    0xd8,
    ...JFIF,
    ...extra,
    ...jpegSegment(0xc0, [
      8,
      ...u16be(height),
      ...u16be(width),
      3,
      1,
      0x22,
      0,
      2,
      0x11,
      1,
      3,
      0x11,
      1,
    ]),
    ...(scan.length > 0
      ? [...jpegSegment(0xda, [3, 1, 0, 2, 0x11, 3, 0x11, 0, 63, 0]), ...scan]
      : []),
    0xff,
    0xd9,
  ]);

export const webpLossless = (width: number, height: number) =>
  new Uint8Array(
    riff([...ascii('VP8L'), ...u32le(5), 0x2f, ...u32le((width - 1) | ((height - 1) << 14))]),
  );

export const webpLossy = (width: number, height: number) =>
  new Uint8Array(
    riff([
      ...ascii('VP8 '),
      ...u32le(10),
      0,
      0,
      0,
      0x9d,
      0x01,
      0x2a,
      ...u16le(width),
      ...u16le(height),
    ]),
  );

export const webpChunk = (type: string, data: number[]) => [
  ...ascii(type),
  ...u32le(data.length),
  ...data,
  ...(data.length % 2 === 1 ? [0] : []),
];

export const webpExtended = (width: number, height: number, flags = 0, extra: number[] = []) =>
  new Uint8Array(
    riff([
      ...ascii('VP8X'),
      ...u32le(10),
      flags,
      0,
      0,
      0,
      ...u24le(width - 1),
      ...u24le(height - 1),
      ...extra,
    ]),
  );

export const box = (type: string, content: number[]) => [
  ...u32be(content.length + 8),
  ...ascii(type),
  ...content,
];

interface AvifOptions {
  itemType?: string;
  itemName?: number[];
  top?: number[];
  meta?: number[];
  properties?: number[];
  withItems?: boolean;
}

export const avif = (width: number, height: number, options: AvifOptions = {}) => {
  const { itemType = 'av01', itemName = [0], top = [], meta = [], properties = [] } = options;
  const items = box('iinf', [
    0,
    0,
    0,
    0,
    0,
    1,
    ...box('infe', [2, 0, 0, 0, 0, 1, 0, 0, ...ascii(itemType), ...itemName]),
  ]);
  const ispe = box('ispe', [0, 0, 0, 0, ...u32be(width), ...u32be(height)]);
  return new Uint8Array([
    ...box('ftyp', [...ascii('avif'), 0, 0, 0, 0, ...ascii('avif'), ...ascii('mif1')]),
    ...box('meta', [
      0,
      0,
      0,
      0,
      ...(options.withItems === false ? [] : items),
      ...box('iprp', box('ipco', [...ispe, ...properties])),
      ...meta,
    ]),
    ...box('mdat', [1, 2, 3]),
    ...top,
  ]);
};

export const text = (value: string) => new TextEncoder().encode(value);
