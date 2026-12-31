import { describe, expect, it } from 'vitest';
import { cleanImage, MAX_SCAN_STEPS } from '../app/sites/image-clean.ts';
import { sniffImage } from '../app/sites/image-format.ts';
import {
  ascii,
  avif,
  box,
  jpeg,
  jpegSegment,
  png,
  pngChunk,
  text,
  webpChunk,
  webpExtended,
  webpLossless,
} from './images.ts';

const GPS = 'GPSLatitude -23.55 GPSLongitude -46.63';
const asText = (bytes: Uint8Array | undefined) => new TextDecoder('latin1').decode(bytes);

const EXIF = jpegSegment(0xe1, [...ascii('Exif'), 0, 0, ...ascii(GPS)]);
const XMP = jpegSegment(0xe1, [...ascii('http://ns.adobe.com/xap/1.0/'), 0, ...ascii(GPS)]);
const IPTC = jpegSegment(0xed, [...ascii('Photoshop 3.0'), 0, ...ascii(GPS)]);
const COMMENT = jpegSegment(0xfe, ascii(GPS));
const SCRIPT = ascii('<html><script>steal()</script></html>');

describe('cleaning a JPEG', () => {
  it('drops the camera data, the location, the comments and what follows the end', () => {
    const dirty = jpeg(
      40,
      30,
      [...EXIF, ...XMP, ...IPTC, ...COMMENT],
      [1, 2, 0xff, 0, 3, 0xff, 0xd0, 4],
    );
    const dirtyWithTail = new Uint8Array([...dirty, ...SCRIPT]);

    const clean = cleanImage(dirtyWithTail, 'jpg');

    expect(asText(dirtyWithTail)).toContain('GPSLatitude');
    expect(asText(clean)).not.toContain('GPS');
    expect(asText(clean)).not.toContain('script');
    expect(asText(clean)).toContain('JFIF');
    expect(sniffImage(clean ?? new Uint8Array())).toEqual({ format: 'jpg', width: 40, height: 30 });
  });

  it('keeps the scan bytes in order, including stuffed bytes and restart markers', () => {
    const scan = [1, 2, 0xff, 0, 3, 0xff, 0xd0, 4];
    const clean = cleanImage(jpeg(8, 8, EXIF, scan), 'jpg') ?? new Uint8Array();

    expect([...clean.slice(-(scan.length + 2))]).toEqual([...scan, 0xff, 0xd9]);
  });

  it('leaves an image without metadata as it was', () => {
    const plain = jpeg(8, 8);

    expect(cleanImage(plain, 'jpg')).toEqual(plain);
  });

  it.each([
    ['a file that stops before the end marker', jpeg(8, 8).slice(0, -2)],
    [
      'a segment that runs past the file',
      new Uint8Array([...jpeg(8, 8).slice(0, 4), 0xff, 0xe1, 0xff]),
    ],
  ])('refuses %s', (_name, bytes) => {
    expect(cleanImage(bytes, 'jpg')).toBeUndefined();
  });

  it('gives up on a 1 MiB file made of tiny segments after a bounded number of them', () => {
    const tiny = jpegSegment(0xfe, []);
    const bytes = new Uint8Array(1024 * 1024);
    bytes.set([0xff, 0xd8]);
    for (let offset = 2; offset + tiny.length <= bytes.length; offset += tiny.length) {
      bytes.set(tiny, offset);
    }

    expect(cleanImage(bytes, 'jpg')).toBeUndefined();
  });

  it('cleans a 1 MiB scan with a normal number of stuffed bytes', () => {
    const scan = Array.from({ length: 1024 * 1024 }, (_, index) => (index % 200 === 0 ? 0xff : 7));
    const stuffed = scan.flatMap((byte) => (byte === 0xff ? [0xff, 0] : [byte]));
    const bytes = jpeg(8, 8, EXIF, stuffed);

    expect(cleanImage(bytes, 'jpg')?.byteLength).toBe(bytes.byteLength - EXIF.length);
  });

  it('bounds the work on a scan that is all stuffed bytes or all fill bytes', () => {
    const pairs = (count: number) => Array.from({ length: count }, () => [0xff, 0]).flat();
    const fills = (count: number) => Array.from({ length: count }, () => 0xff);

    expect(cleanImage(jpeg(8, 8, [], pairs(MAX_SCAN_STEPS - 2)), 'jpg')).toBeDefined();
    expect(cleanImage(jpeg(8, 8, [], pairs(512 * 1024)), 'jpg')).toBeUndefined();
    expect(cleanImage(jpeg(8, 8, [], fills(1024 * 1024)), 'jpg')).toBeUndefined();
  });

  it('keeps only the 16 bytes of the JFIF header, without a thumbnail', () => {
    const plain = jpeg(8, 8);
    const jfif = jpegSegment(0xe0, [
      ...ascii('JFIF'),
      0,
      1,
      1,
      0,
      0,
      1,
      0,
      1,
      2,
      2,
      9,
      9,
      9,
      9,
      9,
      9,
      9,
      9,
      9,
      9,
      9,
      9,
    ]);
    const withThumbnail = new Uint8Array([...plain.slice(0, 2), ...jfif, ...plain.slice(20)]);

    expect(cleanImage(withThumbnail, 'jpg')).toEqual(plain);
  });
});

describe('cleaning a PNG', () => {
  it('drops text, time and EXIF chunks and what follows the end', () => {
    const dirty = png(20, 10, [
      ...pngChunk('tEXt', [...ascii('Comment'), 0, ...ascii(GPS)]),
      ...pngChunk('eXIf', ascii(GPS)),
      ...pngChunk('iTXt', ascii(GPS)),
      ...pngChunk('tIME', [0, 0, 0, 0, 0, 0, 0]),
      ...pngChunk('IDAT', [1, 2, 3]),
    ]);
    const withTail = new Uint8Array([...dirty, ...SCRIPT]);

    const clean = cleanImage(withTail, 'png');

    expect(asText(clean)).not.toContain('GPS');
    expect(asText(clean)).not.toContain('script');
    expect(asText(clean)).toContain('IDAT');
    expect(sniffImage(clean ?? new Uint8Array())).toEqual({ format: 'png', width: 20, height: 10 });
  });

  it('refuses an end chunk that carries data', () => {
    const marked = new Uint8Array([
      ...png(10, 10).slice(0, -12),
      ...pngChunk('IEND', [1, 2, 3, 4]),
    ]);

    expect(cleanImage(marked, 'png')).toBeUndefined();
  });

  it.each([
    ['a cut file', png(10, 10).slice(0, -6)],
    ['a file without its end chunk', png(10, 10).slice(0, -12)],
    [
      'a chunk longer than the file',
      new Uint8Array([
        ...png(10, 10).slice(0, 33),
        0x7f,
        0xff,
        0xff,
        0xff,
        ...ascii('IDAT'),
        0,
        0,
        0,
        0,
      ]),
    ],
  ])('refuses %s', (_name, bytes) => {
    expect(cleanImage(bytes, 'png')).toBeUndefined();
  });

  it('refuses a PNG that is an SVG renamed', () => {
    expect(sniffImage(text('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeUndefined();
  });
});

describe('cleaning a WebP', () => {
  const ICC = 0x20;
  const EXIF_FLAG = 0x08;
  const XMP_FLAG = 0x04;

  it('drops the EXIF, XMP and ICC chunks, clears their flags and fixes the size', () => {
    const dirty = webpExtended(30, 20, ICC | EXIF_FLAG | XMP_FLAG, [
      ...webpChunk('ICCP', [1, 2, 3]),
      ...webpChunk('EXIF', ascii(GPS)),
      ...webpChunk('XMP ', ascii(GPS)),
      ...webpChunk('ALPH', [9, 9]),
    ]);

    const clean = cleanImage(dirty, 'webp') ?? new Uint8Array();
    const view = new DataView(clean.buffer);

    expect(asText(clean)).not.toContain('GPS');
    expect(asText(clean)).not.toContain('EXIF');
    expect(asText(clean)).toContain('ALPH');
    expect(clean[20]).toBe(0);
    expect(view.getUint32(4, true)).toBe(clean.byteLength - 8);
    expect(sniffImage(clean)).toEqual({ format: 'webp', width: 30, height: 20 });
  });

  it('refuses a file with more chunks than the limit instead of cutting it', () => {
    const junk = Array.from({ length: 5000 }, () => webpChunk('JUNK', [])).flat();

    expect(cleanImage(webpExtended(30, 20, 0, junk), 'webp')).toBeUndefined();
  });

  it('drops the chunks of an animation frame that are not image data', () => {
    const frame = webpChunk('ANMF', [
      ...Array.from({ length: 16 }, () => 0),
      ...webpChunk('VP8L', [1, 2, 3]),
      ...webpChunk('EXIF', ascii(GPS)),
      ...webpChunk('JUNK', [4, 4]),
    ]);

    const clean = cleanImage(webpExtended(30, 20, 0x02, frame), 'webp') ?? new Uint8Array();

    expect(asText(clean)).toContain('VP8L');
    expect(asText(clean)).not.toContain('GPS');
    expect(asText(clean)).not.toContain('JUNK');
    expect(new DataView(clean.buffer).getUint32(4, true)).toBe(clean.byteLength - 8);
  });

  it('leaves a plain lossless image as it was', () => {
    const plain = webpLossless(10, 10);

    expect(cleanImage(plain, 'webp')).toEqual(plain);
  });

  it('refuses a chunk longer than the file', () => {
    const bytes = webpLossless(10, 10);
    new DataView(bytes.buffer).setUint32(16, 0xffff, true);

    expect(cleanImage(bytes, 'webp')).toBeUndefined();
  });
});

describe('cleaning an AVIF', () => {
  it('reads the format and size and keeps an image without metadata items', () => {
    const image = avif(64, 48);

    expect(sniffImage(image)).toEqual({ format: 'avif', width: 64, height: 48 });
    expect(cleanImage(image, 'avif')).toEqual(image);
  });

  it.each([
    ['an ICC color profile', { properties: box('colr', [...ascii('prof'), 1, 2, 3]) }],
    ['a free box with content', { top: box('free', [1, 2, 3]) }],
    ['a skip box with content', { top: box('skip', [1]) }],
    ['a second meta box', { top: box('meta', [0, 0, 0, 0]) }],
    ['a uuid box at the top', { top: box('uuid', [1, 2, 3, 4]) }],
    ['a uuid box in meta', { meta: box('uuid', [1, 2, 3, 4]) }],
    ['an xml box in meta', { meta: box('xml ', ascii('<x/>')) }],
    ['an idat box in meta', { meta: box('idat', [1]) }],
    ['a second iinf box', { meta: box('iinf', [0, 0, 0, 0, 0, 0]) }],
    ['a property it does not know', { properties: box('uuid', [1]) }],
    ['an item name', { itemName: ascii('GPS') }],
    ['no item list', { withItems: false }],
  ])('refuses an AVIF with %s', (_name, options) => {
    expect(cleanImage(avif(64, 48, options), 'avif')).toBeUndefined();
  });

  it('keeps an AVIF with an nclx color box and empty free boxes', () => {
    const image = avif(64, 48, {
      properties: box('colr', [...ascii('nclx'), 0, 1, 0, 13, 0, 6, 0]),
      top: box('free', []),
    });

    expect(cleanImage(image, 'avif')).toEqual(image);
  });

  it.each(['Exif', 'mime', 'uri '])('refuses an AVIF that carries a %s item', (type) => {
    expect(cleanImage(avif(64, 48, { itemType: type }), 'avif')).toBeUndefined();
  });

  it('does not read an AVIF with data after its last box', () => {
    expect(sniffImage(new Uint8Array([...avif(64, 48), ...SCRIPT]))).toBeUndefined();
  });

  it('does not read a file that is not an AVIF', () => {
    const heic = avif(64, 48);
    heic.set(ascii('heic'), 8);
    heic.set(ascii('heic'), 16);
    expect(sniffImage(heic)).toBeUndefined();
  });
});
