import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import {
  imageKeysIn,
  imagePrefix,
  IMAGE_FORMATS,
  imageTypeOf,
  isPublicImageKey,
  ownsImageKeys,
  publicImagePrefix,
  siteSchema,
} from '../src/index.ts';

const SITE = 'a1b2c3d4-0000-4000-8000-000000000001';
const OTHER = 'a1b2c3d4-0000-4000-8000-000000000002';
const HASH = 'abcdef0123456789abcdef01';

describe('image keys', () => {
  it('lists the allowed formats with their types and no SVG', () => {
    expect(IMAGE_FORMATS).toEqual(['webp', 'png', 'jpg', 'avif']);
    expect(imageTypeOf('x.avif')).toBe('image/avif');
    expect(imageTypeOf('x.jpg')).toBe('image/jpeg');
  });

  it('tells public keys from private ones', () => {
    expect(isPublicImageKey(`${publicImagePrefix(SITE)}${HASH}.webp`)).toBe(true);
    expect(isPublicImageKey(`${imagePrefix(SITE)}${HASH}.webp`)).toBe(false);
    expect(isPublicImageKey(`${publicImagePrefix(SITE)}${HASH}.svg`)).toBe(false);
    expect(isPublicImageKey(`${publicImagePrefix(SITE)}../${HASH}.webp`)).toBe(false);
  });

  it('finds both kinds of key in a document', () => {
    const keys = [`${imagePrefix(SITE)}${HASH}.png`, `${publicImagePrefix(SITE)}${HASH}.avif`];
    expect(imageKeysIn(JSON.stringify({ a: keys[0], b: keys[1] }))).toEqual(keys);
  });

  it('accepts the keys of its own site only', () => {
    const own = siteSchema.parse(example);
    const withLogo = (key: string) => ({ ...own, meta: { ...own.meta, ogImage: key } });
    expect(ownsImageKeys(withLogo(`${publicImagePrefix(SITE)}${HASH}.webp`), SITE)).toBe(true);
    expect(ownsImageKeys(withLogo(`${imagePrefix(SITE)}${HASH}.webp`), SITE)).toBe(true);
    expect(ownsImageKeys(withLogo(`${publicImagePrefix(OTHER)}${HASH}.webp`), SITE)).toBe(false);
    expect(ownsImageKeys(withLogo(`${imagePrefix(OTHER)}${HASH}.webp`), SITE)).toBe(false);
  });
});
