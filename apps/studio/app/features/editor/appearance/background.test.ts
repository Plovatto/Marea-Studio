import { presets } from '@marea/blocks/mare-library';
import { LIMITS, sectionSchema, type Site } from '@marea/schema';
import { describe, expect, it } from 'vitest';
import { defaultSite } from '../../../sites/default-site.ts';
import {
  BACKGROUND_TYPES,
  backgroundOf,
  editMare,
  photoOf,
  setBackground,
  swatches,
  type PaintType,
} from './background.ts';
import { roomForMare } from '@marea/schema';
import { createEditorStore } from '../shared/index.ts';
import {
  DEFAULT_MARE,
  MARE_LOOKS,
  MARE_PRESET_NAMES,
  withBrandColors,
  withPreset,
} from './mare-presets.ts';

const site = defaultSite('Loja', 'pt-BR');
const id = site.sections[1]?.id ?? '';
const backgroundAt = (value: Site) => value.sections[1]?.background;

describe('setBackground', () => {
  it('replaces the background of one section only', () => {
    const next = setBackground(site, id, { type: 'cor', color: '#0B0B10' });

    expect(backgroundAt(next)).toEqual({ type: 'cor', color: '#0B0B10' });
    expect(next.sections.filter((entry) => entry.background.type !== 'tema')).toHaveLength(1);
    expect(sectionSchema.safeParse(next.sections[1]).success).toBe(true);
  });

  it('returns the same site when nothing changes', () => {
    expect(setBackground(site, id, { type: 'tema' })).toBe(site);
    const painted = setBackground(site, id, { type: 'efeito', pattern: 'grade' });
    expect(setBackground(painted, id, { type: 'efeito', pattern: 'grade' })).toBe(painted);
  });

  it('returns the same site for an unknown section', () => {
    expect(setBackground(site, 'missing', { type: 'cor', color: '#0B0B10' })).toBe(site);
  });

  it.each([
    { type: 'cor', color: 'red' },
    { type: 'cor', color: '#12345' },
    { type: 'degrade', from: '#112233', to: '#445566', angle: 45 },
    { type: 'efeito', pattern: 'ondas' },
    { type: 'imagem' },
  ])('refuses the invalid background %j', (background) => {
    expect(setBackground(site, id, background as never)).toBe(site);
  });

  it('upper-cases the colour it stores', () => {
    const next = setBackground(site, id, { type: 'cor', color: '#abcdef' });

    expect(backgroundAt(next)).toEqual({ type: 'cor', color: '#ABCDEF' });
  });
});

describe('background defaults', () => {
  const PAINTS = BACKGROUND_TYPES.filter((type): type is PaintType => type !== 'imagem');

  it.each(PAINTS)('builds a valid %s from the site colours', (type) => {
    const background = backgroundOf(type, site.theme);

    expect(background.type).toBe(type);
    expect(setBackground(site, id, background)).toBeDefined();
    expect(sectionSchema.safeParse({ ...site.sections[1], background }).success).toBe(true);
  });

  it('starts a colour and a gradient from the brand colours', () => {
    const { accent, accent2 } = site.theme;

    expect(backgroundOf('cor', site.theme)).toEqual({ type: 'cor', color: accent });
    expect(backgroundOf('degrade', site.theme)).toEqual({
      type: 'degrade',
      from: accent,
      to: accent2,
      angle: 135,
    });
  });

  it('lists the brand colour once among the swatches', () => {
    expect(swatches('#0E6E78')).toHaveLength(8);
    expect(swatches('#0B0B10')).toHaveLength(7);
    expect(swatches('#0E6E78')).toContain('#0E6E78');
  });
});

describe('background history', () => {
  it('keeps one undo step per pick and one per drag', () => {
    const store = createEditorStore(site);
    const pick = (background: Parameters<typeof setBackground>[2], editing?: string) =>
      store.getState().change((current) => setBackground(current, id, background), editing);

    pick({ type: 'cor', color: '#0B0B10' });
    pick({ type: 'cor', color: '#111111' }, 'drag');
    pick({ type: 'cor', color: '#222222' }, 'drag');
    pick({ type: 'cor', color: '#333333' }, 'drag');
    store.temporal.getState().undo();
    expect(backgroundAt(store.getState().site)).toEqual({ type: 'cor', color: '#0B0B10' });
    store.temporal.getState().undo();
    expect(backgroundAt(store.getState().site)).toEqual({ type: 'tema' });
  });

  it('refuses a background that takes the page past the size limit', () => {
    const bytes = (value: object) => new TextEncoder().encode(JSON.stringify(value)).length;
    const room = LIMITS.siteBytes - bytes({ ...site, pad: '' }) - 10;
    const tight = { ...site, pad: 'a'.repeat(room) };
    const store = createEditorStore(tight);

    const changed = store
      .getState()
      .change((current) => setBackground(current, id, { type: 'cor', color: '#0B0B10' }));

    expect(changed).toBe(false);
    expect(store.getState()).toMatchObject({ site: tight, full: true });
  });
});

describe('photoOf', () => {
  const key = 'sites/site-1/img/photo1234567.webp';

  it('starts a new image still and under a medium overlay', () => {
    expect(photoOf(key, { type: 'tema' })).toEqual({
      type: 'imagem',
      imageKey: key,
      effect: 'parada',
      overlay: 45,
    });
  });

  it('keeps the effect and overlay when the image is replaced', () => {
    const current = { type: 'imagem', imageKey: key, effect: 'zoom', overlay: 65 } as const;
    const next = 'sites/site-1/img/other123456.jpg';

    expect(photoOf(next, current)).toEqual({ ...current, imageKey: next });
  });
});

describe('animated (Maré) looks', () => {
  const tuned = {
    ...DEFAULT_MARE,
    scale: 1.7,
    pointer: 'swirl',
    overlay: 65,
    splash: false,
  } as const;

  it.each(MARE_PRESET_NAMES)(
    'applies the %s look as valid data and keeps the other picks',
    (preset) => {
      const next = withPreset(tuned, preset);
      const { colors, style, background } = MARE_LOOKS[preset];

      expect(next).toMatchObject({ preset, style, background, colors: [...colors] });
      expect(next).toMatchObject({ pointer: 'swirl', overlay: 65, splash: false, parallax: false });
      expect(sectionSchema.safeParse({ ...site.sections[1], background: next }).success).toBe(true);
    },
  );

  it('lists the 19 looks of the mockup in its order', () => {
    expect(MARE_PRESET_NAMES).toEqual([
      'silk',
      'ocean',
      'aurora',
      'dusk',
      'pearl',
      'pastel',
      'neon',
      'mint',
      'lava',
      'chrome',
      'midnight',
      'orchid',
      'tide',
      'nightfall',
      'amber',
      'dawn',
      'breeze',
      'lagoon',
      'glow',
    ]);
  });

  it('keeps the tuning a look does not set', () => {
    expect(withPreset(tuned, 'aurora').scale).toBeCloseTo(1.7);
    expect(withPreset(tuned, 'ocean').scale).toBeCloseTo(0.9);
  });

  it('builds brand colors on a page-matching base', () => {
    const colors = ['#0e6e78', '#123456'];

    expect(withBrandColors(DEFAULT_MARE, colors, true)).toMatchObject({
      preset: 'marca',
      colors: ['#0E6E78', '#123456'],
      background: '#07070C',
    });
    expect(withBrandColors(DEFAULT_MARE, colors, false).background).toBe('#F6F4F0');
  });

  it('matches the presets of the library the published page draws with', () => {
    const tuning = [
      'speed',
      'scale',
      'amplitude',
      'warp',
      'sheen',
      'tilt',
      'grain',
      'seed',
    ] as const;

    expect(new Set(Object.keys(presets))).toEqual(new Set(MARE_PRESET_NAMES));
    for (const preset of MARE_PRESET_NAMES) {
      const library = presets[preset];
      const look: Partial<Record<(typeof tuning)[number], number>> = MARE_LOOKS[preset];
      expect({
        style: library.style,
        background: library.background?.toUpperCase(),
        colors: Array.isArray(library.colors)
          ? library.colors.map((color) => color.toUpperCase())
          : library.colors,
      }).toEqual({
        style: MARE_LOOKS[preset].style,
        background: MARE_LOOKS[preset].background,
        colors: [...MARE_LOOKS[preset].colors],
      });
      for (const key of tuning) expect(look[key]).toBe(library[key]);
    }
  });

  it('keeps at most three animated backgrounds on a site', () => {
    const ids = site.sections.map((section) => section.id);
    const animated = ids
      .slice(0, 3)
      .reduce((current, sectionId) => setBackground(current, sectionId, DEFAULT_MARE), site);
    const fourth = ids[3] ?? '';

    expect(animated.sections.filter((section) => section.background.type === 'mare')).toHaveLength(
      3,
    );
    expect(roomForMare(animated, fourth)).toBe(false);
    expect(roomForMare(animated, ids[0] ?? '')).toBe(true);
    expect(setBackground(animated, fourth, DEFAULT_MARE)).toBe(animated);
    expect(
      backgroundAt(editMare(animated, ids[1] ?? '', (mare) => ({ ...mare, speed: 1.6 }))),
    ).toMatchObject({ speed: 1.6 });
  });

  it('edits only an animated background', () => {
    const faster = (mare: typeof DEFAULT_MARE) => ({ ...mare, speed: 1.6 });
    const animated = setBackground(site, id, DEFAULT_MARE);

    expect(editMare(site, id, faster)).toBe(site);
    expect(backgroundAt(editMare(animated, id, faster))).toMatchObject({ speed: 1.6 });
    expect(editMare(animated, id, (mare) => ({ ...mare, speed: 9 }))).toBe(animated);
  });
});
