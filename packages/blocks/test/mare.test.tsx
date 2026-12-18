import { IMAGE_OVERLAYS, type Site } from '@marea/schema';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { contrast, mareOverlay, mix, sectionPalette, type Mare } from '../src/colors.ts';
import { BackgroundPreview, renderSite } from '../src/index.ts';
import { mareEngineFrom, mareSettings } from '../src/mare.ts';
import { hero, site } from './fixtures.ts';

const OCEAN: Mare = {
  type: 'mare',
  preset: 'ocean',
  style: 'silk',
  colors: ['#020B2B', '#0A3D91', '#1E7FD6', '#4CC7DD', '#D6FBFF'],
  background: '#01061A',
  speed: 0.6,
  scale: 0.95,
  amplitude: 1,
  warp: 0.95,
  sheen: 0.7,
  tilt: 0.35,
  grain: 0.2,
  seed: 2.1,
  pointer: 'lens',
  splash: true,
  parallax: false,
  overlay: 25,
};
const PEARL: Mare = {
  ...OCEAN,
  preset: 'pearl',
  colors: ['#E9E4F5', '#F6EEF0', '#FFFFFF', '#E3ECF7', '#D9D2EC'],
  background: '#F4F1F8',
  overlay: 0,
};
const TIDE: Mare = {
  ...OCEAN,
  preset: 'tide',
  style: 'waves',
  colors: ['#9FD3E0', '#4FA3C4', '#1F6F9F', '#0F4A7A', '#0A2E55'],
  background: '#CFE6EE',
};
const HARSH: Mare = {
  ...OCEAN,
  preset: 'marca',
  colors: ['#FFFFFF', '#000000', '#FF0000', '#00FF00', '#0000FF', '#FFFF00'],
  background: '#777777',
};
const ACCENTS = ['#0E6E78', '#FFF9B0', '#000000', '#FF0000'];
const shaded = (color: string, overlay: number) => mix(color, '#000000', overlay / 100);

describe('text over the animated background', () => {
  it.each(
    [OCEAN, PEARL, TIDE, HARSH].flatMap((mare) =>
      IMAGE_OVERLAYS.flatMap((overlay) =>
        ACCENTS.map((accent) => [mare.preset, { ...mare, overlay }, accent] as const),
      ),
    ),
  )('keeps every text readable over each color of %s', (_name, mare, accent) => {
    const palette = sectionPalette(mare, '#FFFFFF', accent);
    const level = mareOverlay(mare, accent);

    expect(level).toBeGreaterThanOrEqual(mare.overlay);
    expect(IMAGE_OVERLAYS).toContain(level);
    for (const color of [mare.background, ...mare.colors]) {
      expect(palette.stops).toContain(shaded(color, level));
    }
    for (const background of [...palette.stops, palette.surface, palette.tint]) {
      for (const text of [palette.fg, palette.muted, palette.accentText]) {
        expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('keeps the picked shade when the text already reads well', () => {
    expect(mareOverlay(PEARL, '#0E6E78')).toBe(0);
    expect(sectionPalette(PEARL, '#FFFFFF', '#0E6E78').background).toBe('#F4F1F8');
  });

  it('darkens a bright drawing until light text reads well', () => {
    expect(mareOverlay({ ...OCEAN, overlay: 0 }, '#0E6E78')).toBe(65);
    expect(mareOverlay({ ...OCEAN, overlay: 65 }, '#0E6E78')).toBe(65);
  });

  it.each([
    ['aurora', ['#00E6A0', '#00B8F0', '#7A5CFF', '#FF5FD2'], '#030712'],
    ['dusk', ['#1A1446', '#4F2A80', '#B53D7A', '#F07A58', '#FFD07A'], '#100B2A'],
    ['neon', ['#FF0080', '#7928CA', '#0070F3', '#00DFD8', '#F9CB28'], '#000000'],
    ['lava', ['#2A0505', '#8F1416', '#E0401C', '#FF8A1F', '#FFD25A'], '#0A0101'],
    ['marca', ['#0E6E78', '#123456', '#2A4D5E'], '#07070C'],
  ] as const)(
    'also keeps text readable over the white highlights of %s',
    (_name, colors, background) => {
      const mare: Mare = { ...OCEAN, colors: [...colors], background, sheen: 1.2, overlay: 25 };
      const palette = sectionPalette(mare, '#FFFFFF', '#0E6E78');
      const level = mareOverlay(mare, '#0E6E78');

      expect(level).toBe(65);
      expect(palette.stops).toContain(shaded('#FFFFFF', level));
      for (const text of [palette.fg, palette.muted, palette.accentText]) {
        expect(contrast(text, shaded('#FFFFFF', level))).toBeGreaterThanOrEqual(4.5);
      }
    },
  );

  it('does not depend on the page colour', () => {
    expect(sectionPalette(OCEAN, '#000000', '#0E6E78')).toEqual(
      sectionPalette(OCEAN, '#FFFFFF', '#0E6E78'),
    );
  });
});

describe('animated background settings', () => {
  it('passes only closed values and scales the speed with the site rhythm', () => {
    expect(mareSettings(OCEAN, 50)).toEqual({
      style: 'silk',
      colors: OCEAN.colors,
      background: '#01061A',
      speed: 0.6,
      scale: 0.95,
      amplitude: 1,
      warp: 0.95,
      sheen: 0.7,
      tilt: 0.35,
      grain: 0.2,
      pointer: 'lens',
      ripples: 0.8,
      parallax: 0,
      seed: 2.1,
    });
    expect(mareSettings(OCEAN, 0).speed).toBeCloseTo(0.3);
    expect(mareSettings(OCEAN, 100).speed).toBeCloseTo(0.9);
    expect(mareSettings({ ...OCEAN, splash: false, parallax: true }, 50)).toMatchObject({
      ripples: 0,
      parallax: 0.4,
    });
  });
});

describe('animated background engine', () => {
  class FakeMarea {
    readonly supported = true;
    constructor(
      readonly host: unknown,
      readonly options: unknown,
    ) {}
  }
  const palettes: unknown[][] = [];
  const library = {
    Marea: FakeMarea,
    paletteFrom: (...args: unknown[]) => {
      palettes.push(args);
      return ['#112233'];
    },
  };

  it('starts the drawing and builds brand colors with the library', () => {
    const engine = mareEngineFrom(library);
    const options = mareSettings(OCEAN, 50);

    expect(engine.start(null as unknown as HTMLElement, options)).toMatchObject({ options });
    expect(engine.brandColors('#0E6E78')).toEqual(['#112233']);
    expect(palettes).toEqual([['#0E6E78', 'analogous']]);
  });

  it.each([null, 'x', {}, { Marea: FakeMarea }, { Marea: 1, paletteFrom: () => [] }])(
    'refuses a module that is not the library: %j',
    (module) => {
      expect(() => mareEngineFrom(module)).toThrow(TypeError);
    },
  );
});

describe('animated background on the page', () => {
  const withMare = (mare: Mare): Site => ({ ...site, sections: [{ ...hero, background: mare }] });

  it('draws a hidden, inert layer with the plain color and the shade, and no script', () => {
    const page = renderToStaticMarkup(renderSite(withMare(OCEAN), 'pt-BR'));

    expect(page).toContain(
      '<span class="mb-mare" aria-hidden="true" style="--mb-mare-bg:#01061A;--mb-mare-shade:rgba(0,0,0,0.65)"></span>',
    );
    expect(page).not.toContain('<script');
    expect(page).not.toContain('<canvas');
  });

  it('shows the first four colors in the background tile', () => {
    const tile = renderToStaticMarkup(<BackgroundPreview background={OCEAN} theme={site.theme} />);

    expect(tile).toContain('linear-gradient(135deg,#020B2B,#0A3D91,#1E7FD6,#4CC7DD)');
  });
});
