import { describe, expect, it } from 'vitest';
import { faceOf, fontFace, fontId } from '../src/font-face.ts';

const base = '/x/node_modules/@fontsource-variable/inter/files/inter';

describe('font faces', () => {
  it('reads a variable file as the full weight range', () => {
    expect(faceOf(`${base}-latin-wght-normal.woff2`, '/a.woff2')).toEqual({
      id: 'inter',
      face: { weight: '1 1000', subset: 'latin', url: '/a.woff2' },
    });
  });

  it('reads a static file with its weight and subset', () => {
    const path = '/x/node_modules/@fontsource/dm-sans/files/dm-sans-latin-ext-600-normal.woff2';

    expect(faceOf(path, '/b.woff2').face).toMatchObject({ weight: '600', subset: 'latin-ext' });
    expect(faceOf(path, '/b.woff2').id).toBe('dm-sans');
  });

  it('reads an unrelated file as no font', () => {
    expect(faceOf('/x/logo.woff2', '/c').id).toBe('');
  });

  it('turns a family name into its package id', () => {
    expect(fontId('DM Sans')).toBe('dm-sans');
  });

  it('declares the unicode range of the subset and a relative file', () => {
    const latin = fontFace('Inter', { weight: '400', subset: 'latin', url: './a.woff2' });
    const ext = fontFace('Inter', { weight: '400', subset: 'latin-ext', url: './b.woff2' });

    expect(latin).toContain("url('./a.woff2')");
    expect(latin).toContain('unicode-range:U+0000-00FF');
    expect(ext).toContain('unicode-range:U+0100-02BA');
  });
});
