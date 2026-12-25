import { DECORATION_COLORS, decorationSchema, TEXT_CONTRAST, type Decoration } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { contrast, mix, pagePalette, sectionPalette } from '../src/colors.ts';
import { decorationInks } from '../src/decoration-draw.ts';
import { legibleOpacities } from '../src/decoration-legible.ts';
import { cta, hero, html } from './fixtures.ts';
import { BACKGROUNDS } from './samples.ts';

const ACCENT = '#FF6EC7';
const ACCENT2 = '#8B5CF6';
const PAGES = ['#FFFFFF', '#101018', '#777777'] as const;

const entry = (token: string, index: number, opacity = 100): Decoration =>
  decorationSchema.parse({
    id: `deco${String(index).padStart(6, '0')}`,
    anchor: 'corner-tl',
    size: 30,
    rotation: 0,
    opacity,
    art: {
      tag: 'svg',
      attrs: { viewBox: '0 0 10 10', fill: 'none' },
      children: [{ tag: 'rect', attrs: { width: 10, height: 10, fill: token } }],
    },
  });

const stacked = (token: string, count: number, opacity = 100) =>
  Array.from({ length: count }, (_, index) => entry(token, index, opacity));

const shareOf = (opacities: readonly number[]) =>
  1 - opacities.reduce((rest, opacity) => rest * (1 - opacity / 100), 1);

type Reading = Parameters<typeof legibleOpacities>[1];

function expectReadable(reading: Reading, ground: string, share: number) {
  for (const text of [reading.fg, reading.muted, reading.accentText]) {
    for (const stop of reading.stops) {
      const floor = Math.min(TEXT_CONTRAST, contrast(text, stop));
      expect(contrast(text, mix(stop, ground, share))).toBeGreaterThanOrEqual(floor);
    }
  }
}

describe('decorations never make the text unreadable', () => {
  it.each(
    DECORATION_COLORS.flatMap((token) =>
      PAGES.flatMap((page) => [1, 12].map((count) => [token, page, count] as const)),
    ),
  )('keeps %s on %s readable with %s stacked at full strength', (token, page, count) => {
    const inks = decorationInks({ accent: ACCENT, accent2: ACCENT2, pageBg: page });
    const reading = pagePalette(page, ACCENT);
    const list = stacked(token, count);
    const drawn = legibleOpacities(list, reading, inks);
    expect(drawn).toHaveLength(count);
    drawn.forEach((value, index) => {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(list[index]?.opacity ?? 0);
    });
    expectReadable(reading, inks[token], shareOf(drawn));
  });

  it.each(BACKGROUNDS.map((background) => [background.type, background] as const))(
    'holds on a %s section background too, with a lot of art',
    (_type, background) => {
      for (const token of DECORATION_COLORS) {
        const inks = decorationInks({ accent: ACCENT, accent2: ACCENT2, pageBg: '#FFFFFF' });
        const reading = sectionPalette(background, '#FFFFFF', ACCENT);
        const drawn = legibleOpacities(stacked(token, 12), reading, inks);
        expectReadable(reading, inks[token], shareOf(drawn));
      }
    },
  );

  it('dims art painted in the text color, and more of it when stacked', () => {
    const inks = decorationInks({ accent: ACCENT, accent2: ACCENT2, pageBg: '#FFFFFF' });
    const reading = pagePalette('#FFFFFF', ACCENT);
    const [one] = legibleOpacities(stacked('ink', 1), reading, inks);
    const many = legibleOpacities(stacked('ink', 12), reading, inks);
    expect(one).toBeLessThan(100);
    expect(shareOf(many)).toBeLessThanOrEqual(shareOf([one ?? 0]) + 0.05);
  });

  it('keeps a faint decoration and one that cannot hurt as it was', () => {
    const inks = decorationInks({ accent: ACCENT, accent2: ACCENT2, pageBg: '#FFFFFF' });
    const reading = pagePalette('#FFFFFF', ACCENT);
    expect(legibleOpacities(stacked('page', 1), reading, inks)).toEqual([100]);
    expect(legibleOpacities([], reading, inks)).toEqual([]);
  });

  it('counts the root default paint as the text color', () => {
    const inks = decorationInks({ accent: ACCENT, accent2: ACCENT2, pageBg: '#FFFFFF' });
    const reading = pagePalette('#FFFFFF', ACCENT);
    const bare = decorationSchema.parse({
      ...entry('page', 0),
      art: {
        tag: 'svg',
        attrs: { viewBox: '0 0 10 10' },
        children: [{ tag: 'rect', attrs: { width: 10, height: 10 } }],
      },
    });
    const [drawn] = legibleOpacities([bare], reading, inks);
    expect(drawn).toBeLessThan(100);
  });

  it('goes down to nothing when no strength is safe', () => {
    const inks = decorationInks({ accent: '#808080', accent2: ACCENT2, pageBg: '#808080' });
    const reading = {
      fg: '#7F7F7F',
      muted: '#7F7F7F',
      accentText: '#7F7F7F',
      stops: ['#FFFFFF'],
    };
    expect(legibleOpacities(stacked('accent', 3), reading, inks)).toEqual([0, 0, 0]);
  });

  it('shows in the page: art in the text color is drawn weaker than it was asked', () => {
    const drawnOpacity = (token: string) => {
      const markup = html([{ ...hero, decorations: [entry(token, 1)] }, cta], {
        pageBg: '#FFFFFF',
      });
      return Number(/--mb-deco-rot:0deg;opacity:([0-9.]+)/.exec(markup)?.[1]);
    };
    expect(drawnOpacity('ink')).toBeLessThan(1);
    expect(drawnOpacity('page')).toBe(1);
  });
});
