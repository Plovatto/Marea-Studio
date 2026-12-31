import { describe, expect, it } from 'vitest';
import { imageSrc, smallImageSrc } from '../src/image-src.ts';

const ORIGIN = 'https://img.plovatto.dev';
const PUBLIC = 'sites/abc-123/pub/0123456789abcdef01234567.webp';
const PRIVATE = 'sites/abc-123/img/0123456789abcdef01234567.webp';

describe('image address', () => {
  it('has no small copy for a public upload on the image domain', () => {
    expect(smallImageSrc('/_img/', ORIGIN, PUBLIC)).toBeUndefined();
    expect(smallImageSrc('/_img/', ORIGIN, PRIVATE)).toBe('/_img/s/0123456789abcdef01234567.webp');
  });

  it('points a public upload at the image domain with its whole key', () => {
    expect(imageSrc('/_img/', ORIGIN, PUBLIC)).toBe(`${ORIGIN}/${PUBLIC}`);
    expect(imageSrc('/editar/s1/imagens/', ORIGIN, PUBLIC)).toBe(`${ORIGIN}/${PUBLIC}`);
  });

  it('keeps an older upload on the image root of the page', () => {
    expect(imageSrc('/_img/', ORIGIN, PRIVATE)).toBe('/_img/0123456789abcdef01234567.webp');
    expect(imageSrc('/editar/s1/imagens/', '', PRIVATE)).toBe(
      '/editar/s1/imagens/0123456789abcdef01234567.webp',
    );
  });

  it('never builds an address on another host from a key that is not a public upload', () => {
    expect(imageSrc('/_img/', ORIGIN, 'sites/abc/pub/../../x.webp')).toBe('/_img/x.webp');
    expect(imageSrc('/_img/', ORIGIN, 'https://evil.test/a/pub/x.webp')).toBe('/_img/x.webp');
  });
});
