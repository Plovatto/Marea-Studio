import { describe, expect, it } from 'vitest';
import { contrast, gradientEnd, mix, onColor, readable, sectionPalette } from '../src/colors.ts';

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

const PATTERNS = ['pontos', 'grade', 'listras', 'granulado', 'holofote'] as const;
const ANGLES = [135, 180, 90, 'radial'] as const;

function everyTextReadable(palette: ReturnType<typeof sectionPalette>) {
  for (const background of [...palette.stops, palette.surface, palette.tint]) {
    for (const text of [palette.fg, palette.muted, palette.accentText]) {
      expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
    }
  }
}

describe('section backgrounds', () => {
  it.each(PAGES.flatMap((pageBg) => HARD.map((color) => [pageBg, color] as const)))(
    'keeps text readable on page %s with a plain color %s',
    (pageBg, color) => {
      everyTextReadable(sectionPalette({ type: 'cor', color }, pageBg, '#0E6E78'));
    },
  );

  it.each(
    PAGES.flatMap((pageBg) =>
      PATTERNS.flatMap((pattern) => HARD.map((accent) => [pageBg, pattern, accent] as const)),
    ),
  )(
    'keeps text readable on page %s with the %s effect and accent %s',
    (pageBg, pattern, accent) => {
      const palette = sectionPalette({ type: 'efeito', pattern }, pageBg, accent);
      expect(palette.stops).toContain(pageBg);
      everyTextReadable(palette);
    },
  );

  it.each(ANGLES.flatMap((angle) => HARD.map((from) => [angle, from] as const)))(
    'keeps text readable on a %s gradient from %s to every color',
    (angle, from) => {
      for (const to of HARD) {
        everyTextReadable(sectionPalette({ type: 'degrade', from, to, angle }, '#FFFFFF', from));
      }
    },
  );

  it('checks an effect against the page color blended with its ink', () => {
    const palette = sectionPalette({ type: 'efeito', pattern: 'pontos' }, '#FFFFFF', '#0E6E78');
    expect(palette.stops).toEqual(['#FFFFFF', '#AFCFD2']);
  });

  it('drops the drawing when no text colour could stay readable over it', () => {
    const palette = sectionPalette({ type: 'efeito', pattern: 'pontos' }, '#777777', '#000000');
    expect(palette.background).toBe('#777777');
    expect(palette.stops).toEqual(['#777777']);
  });

  it('counts both grain layers where they overlap', () => {
    const combined = 1 - (1 - 0x22 / 255) * (1 - 0x14 / 255);
    const palette = sectionPalette({ type: 'efeito', pattern: 'granulado' }, '#2A2A2A', '#0E6E78');
    expect(palette.stops).toEqual(['#2A2A2A', mix('#2A2A2A', '#FFFFFF', combined)]);
  });

  it('counts the grid lines twice where they cross', () => {
    const crossing = 1 - (1 - 0x33 / 255) ** 2;
    const palette = sectionPalette({ type: 'efeito', pattern: 'grade' }, '#FFFFFF', '#0E6E78');
    expect(palette.stops).toEqual(['#FFFFFF', mix('#FFFFFF', '#0E6E78', crossing)]);
    for (const text of [palette.fg, palette.muted, palette.accentText]) {
      expect(contrast(text, palette.stops[1] ?? '')).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('falls back to the plain page when the overlapping grain would break 4.5:1', () => {
    const palette = sectionPalette({ type: 'efeito', pattern: 'granulado' }, '#5A5A5A', '#0E6E78');
    expect(palette.background).toBe('#5A5A5A');
    expect(palette.stops).toEqual(['#5A5A5A']);
  });

  it('lets a dark page keep light text under an effect', () => {
    const palette = sectionPalette({ type: 'efeito', pattern: 'granulado' }, '#0B0B10', '#0E6E78');
    expect(contrast(palette.fg, '#0B0B10')).toBeGreaterThan(10);
  });
});
