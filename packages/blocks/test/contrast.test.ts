import { describe, expect, it } from 'vitest';
import { contrast, gradientEnd, readable, sectionPalette, onColor } from '../src/colors.ts';

const HARD = ['#FFF9B0', '#000000', '#777777', '#FFFFFF', '#0E6E78', '#FF0000'];
const PAGES = ['#FFFFFF', '#000000', '#777777', '#FFF9B0', '#0B0B10'];

describe('readable colors', () => {
  it('measures the WCAG ratio', () => {
    expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21);
    expect(contrast('#777777', '#777777')).toBe(1);
  });

  it('keeps a color that already passes', () => {
    expect(readable('#000000', ['#FFFFFF'])).toBe('#000000');
  });

  it.each(HARD)('derives a readable version of %s on itself', (color) => {
    expect(contrast(readable(color, [color]), color)).toBeGreaterThanOrEqual(4.5);
  });

  it('falls back to black or white when nothing passes everywhere', () => {
    expect(['#000000', '#FFFFFF']).toContain(
      readable('#777777', ['#000000', '#FFFFFF', '#767676']),
    );
  });

  it.each(HARD)('picks readable text on a filled %s', (color) => {
    expect(contrast(onColor(color), color)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(HARD)('ends a gradient from %s where the text stays readable', (from) => {
    const text = onColor(from);
    for (const to of HARD) {
      const end = gradientEnd(from, to, text);
      expect(contrast(text, end)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('section palette', () => {
  it.each(PAGES.flatMap((pageBg) => HARD.map((accent) => [pageBg, accent] as const)))(
    'keeps every text readable on page %s with accent %s',
    (pageBg, accent) => {
      const palette = sectionPalette({ type: 'tema' }, pageBg, accent);
      for (const background of [pageBg, palette.surface, palette.tint]) {
        for (const text of [palette.fg, palette.muted, palette.accentText]) {
          expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
        }
      }
    },
  );

  it.each(HARD)('keeps text readable over a gradient starting at %s', (from) => {
    for (const to of HARD) {
      const palette = sectionPalette({ type: 'degrade', from, to, angle: 90 }, '#FFFFFF', from);
      for (const background of palette.stops) {
        for (const text of [palette.fg, palette.muted, palette.accentText]) {
          expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });
});
