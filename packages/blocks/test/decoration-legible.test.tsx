import {
  DECORATION_COLORS,
  decorationSchema,
  sectionSchema,
  TEXT_CONTRAST,
  type Decoration,
} from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { contrast, mix, pagePalette, sectionPalette } from '../src/colors.ts';
import { decorationInks } from '../src/decoration-draw.ts';
import { legibleOpacities, opaqueTextGrounds } from '../src/decoration-legible.ts';
import { benefits, cta, hero, html, site } from './fixtures.ts';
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
      const floor = Math.min(TEXT_CONTRAST + 0.25, contrast(text, stop));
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

const OPACITY = /--mb-deco-rot:0deg;opacity:([0-9.]+)/;

const drawnOpacity = (section: Parameters<typeof html>[0][number], theme = {}) =>
  Number(OPACITY.exec(html([section, cta], theme))?.[1]);

const withArt = (token: string, extra: Record<string, unknown>) =>
  sectionSchema.parse({ ...benefits, decorations: [entry(token, 1)], ...extra });

const GLASS = { blur: 12, saturation: 100, tint: '#000000', opacity: 40, highlight: false };

describe('art only on sections whose text surfaces are opaque', () => {
  it('draws no art over a translucent card on a mid gray section (review input 1)', () => {
    const section = withArt('accent2', {
      background: { type: 'cor', color: '#A0A0A0' },
      style: { card: { glass: GLASS } },
    });
    const theme = { accent: '#000000', accent2: '#FFFFFF' };
    expect(drawnOpacity(section, theme)).toBe(0);
  });

  it('draws no art on a section with free text in its own color (review input 2)', () => {
    const free = {
      id: 'freetext001',
      kind: 'texto',
      x: 0,
      y: 0,
      w: 200,
      rot: 0,
      z: 1,
      opacity: 100,
      text: 'Hello',
      size: 'm',
      font: 'mao',
      weight: 'forte',
      color: '#767676',
    };
    const section = withArt('accent2', { free: [free] });
    expect(drawnOpacity(section, { pageBg: '#FFFFFF', accent2: '#FFFFFF' })).toBe(0);
    expect(
      drawnOpacity({ ...section, free: [{ ...free, color: undefined }] } as never, {
        pageBg: '#FFFFFF',
      }),
    ).toBeGreaterThan(0);
  });

  it('draws no art under a translucent background overlay (review input 3)', () => {
    const section = withArt('accent2', {
      style: { background: { background: [{ type: 'solid', color: 'rgba(150, 150, 150, 0.7)' }] } },
    });
    expect(drawnOpacity(section, { pageBg: '#000000', accent2: '#FFFFFF' })).toBe(0);
  });

  const style = (value: Record<string, unknown>) =>
    sectionSchema.parse({ ...benefits, style: value });
  const faded = { background: [{ type: 'solid', color: 'rgba(10, 20, 30, 0.5)' }] };

  it.each([
    ['card glass', { card: { glass: GLASS } }],
    ['button glass', { button: { glass: GLASS } }],
    ['title glass', { title: { glass: GLASS } }],
    ['section glass', { section: { glass: GLASS } }],
    ['card opacity below 100', { card: { opacity: 90 } }],
    ['button opacity below 100', { button: { opacity: 99 } }],
    ['card fill with alpha', { card: faded }],
    ['title fill with alpha', { title: faded }],
    ['section fill with alpha', { section: faded }],
    [
      'a gradient stop with alpha',
      {
        card: {
          background: [
            {
              type: 'linear',
              angle: 90,
              stops: [
                { color: '#FF0000', position: 0 },
                { color: 'rgba(0, 0, 255, 0.4)', position: 100 },
              ],
            },
          ],
        },
      },
    ],
    ['a background overlay', { background: { background: [{ type: 'solid', color: '#FFFFFF' }] } }],
  ])('turns the art off for %s', (_name, value) => {
    expect(opaqueTextGrounds(style(value), site.theme)).toBe(false);
  });

  it.each([
    ['no style', {}],
    ['an opaque card', { card: { background: [{ type: 'solid', color: '#FFFFFF' }] } }],
    ['an alpha of 1', { card: { background: [{ type: 'solid', color: 'rgba(1, 2, 3, 1)' }] } }],
    [
      'a translucent shadow only',
      {
        card: {
          shadows: [{ x: 0, y: 8, blur: 8, spread: 0, color: 'rgba(0, 0, 0, 0.25)', inset: false }],
        },
      },
    ],
    ['an image style', { image: { opacity: 50 } }],
  ])('keeps the art for %s', (_name, value) => {
    expect(opaqueTextGrounds(style(value), site.theme)).toBe(true);
  });

  it('turns the art off for the translucent theme card and button styles', () => {
    expect(opaqueTextGrounds(benefits, { ...site.theme, card: 'vidro' })).toBe(false);
    expect(opaqueTextGrounds(benefits, { ...site.theme, button: 'vidro' })).toBe(false);
    expect(opaqueTextGrounds(benefits, { ...site.theme, card: 'borda', button: 'solido' })).toBe(
      true,
    );
  });

  it('turns the art off only for text elements with their own color', () => {
    const place = { x: 0, y: 0, w: 200, rot: 0, z: 1, opacity: 100 };
    const text = {
      ...place,
      id: 'freetext002',
      kind: 'texto',
      text: 'a',
      size: 'm',
      font: 'mao',
      weight: 'forte',
    };
    const badge = { ...place, id: 'freebadge01', kind: 'selo', text: 'a', spin: false };
    const shape = {
      ...place,
      id: 'freeshape01',
      kind: 'forma',
      shape: 'circulo',
      glow: false,
      color: '#112233',
    };
    const of = (free: unknown[]) => sectionSchema.parse({ ...benefits, free });
    expect(opaqueTextGrounds(of([text, badge, shape]), site.theme)).toBe(true);
    expect(opaqueTextGrounds(of([{ ...text, color: '#112233' }]), site.theme)).toBe(false);
    expect(opaqueTextGrounds(of([{ ...badge, color: '#112233' }]), site.theme)).toBe(false);
  });
});
