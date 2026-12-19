import type { Site } from '@marea/schema';
import { effectPaint, type Pattern } from './effects.ts';

type Background = Site['sections'][number]['background'];
export type Mare = Extract<Background, { type: 'mare' }>;

const TEXT_CONTRAST = 4.5;
const WHITE = '#FFFFFF';
const BLACK = '#000000';
const LIGHT_TEXT = '#F4F2EE';
const PAINTED_LIGHT_TEXT = '#F7F5F2';
const DARK_TEXT = '#16151A';
const ON_DARK = '#0B0B10';
const NEARLY_WHITE = 0.93;
const BLEND_STEPS = 100;
const GRADIENT_SAMPLES = [0.25, 0.5, 0.75, 1];

const channels = (hex: string) =>
  [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));

export function luminance(hex: string) {
  const [red = 0, green = 0, blue = 0] = channels(hex).map((value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function contrast(first: string, second: string) {
  const [low = 0, high = 0] = [luminance(first), luminance(second)].sort((a, b) => a - b);
  return (high + 0.05) / (low + 0.05);
}

export function mix(from: string, to: string, weight: number) {
  const target = channels(to);
  const blended = channels(from).map((value, index) =>
    Math.round(value + ((target[index] ?? 0) - value) * weight)
      .toString(16)
      .padStart(2, '0'),
  );
  return `#${blended.join('')}`.toUpperCase();
}

function closest(color: string, passes: (candidate: string) => boolean) {
  for (let step = 0; step <= BLEND_STEPS; step += 1) {
    for (const end of [WHITE, BLACK]) {
      const candidate = mix(color, end, step / BLEND_STEPS);
      if (passes(candidate)) return candidate;
    }
  }
  return undefined;
}

const worst = (color: string, against: readonly string[]) =>
  Math.min(...against.map((background) => contrast(color, background)));

export const prefersLight = (background: string) =>
  contrast(WHITE, background) > contrast(BLACK, background);

export const keepsText = (
  palette: Readonly<{ fg: string; muted: string; accentText: string }>,
  background: string,
) =>
  [palette.fg, palette.muted, palette.accentText].every(
    (text) => contrast(text, background) >= TEXT_CONTRAST,
  );

const KEPT = 256;

function remember<Value>(cache: Map<string, Value>, key: string, make: () => Value) {
  const known = cache.get(key);
  if (known !== undefined) return known;
  const value = make();
  if (cache.size >= KEPT) cache.clear();
  cache.set(key, value);
  return value;
}

const readables = new Map<string, string>();

export const readable = (color: string, against: readonly string[]) =>
  remember(readables, `${color}|${against.join()}`, () => {
    const found = closest(color, (candidate) => worst(candidate, against) >= TEXT_CONTRAST);
    if (found) return found;
    return worst(WHITE, against) > worst(BLACK, against) ? WHITE : BLACK;
  });

export function keptInk(
  ink: string,
  fill: string | undefined,
  grounds: readonly string[],
  steps: readonly number[],
  dim = 1,
) {
  const passes = (candidate: string, opacity: number) =>
    grounds.every(
      (ground) =>
        contrast(
          mix(ground, candidate, (opacity / 100) * dim),
          mix(ground, fill ?? ground, (opacity / 100) * dim),
        ) >= TEXT_CONTRAST,
    );
  const opacity = steps.find((step) => passes(ink, step));
  if (opacity !== undefined) return { ink, opacity };
  const darker = closest(ink, (candidate) => passes(candidate, 100));
  return darker ? { ink: darker, opacity: 100 } : undefined;
}

export function onColor(background: string) {
  const preferred = contrast(WHITE, background) > contrast(ON_DARK, background) ? WHITE : ON_DARK;
  return readable(preferred, [background]);
}

export function gradientEnd(from: string, to: string, text: string) {
  const passes = (end: string) =>
    GRADIENT_SAMPLES.every((at) => contrast(text, mix(from, end, at)) >= TEXT_CONTRAST);
  return closest(to, passes) ?? from;
}

interface PaletteSource {
  background: string;
  edge: string;
  stops: readonly string[];
  fg: string;
  muted: string;
  surface: string;
  border: string;
  accent: string;
}

function palette({ fg, muted, surface: seed, accent, ...source }: PaletteSource) {
  const surface = readable(seed, [fg]);
  const tint = readable(mix(surface, accent, 0.15), [fg]);
  const backgrounds = [...source.stops, surface, tint];
  return {
    ...source,
    fg,
    surface,
    tint,
    muted: readable(muted, backgrounds),
    accentText: readable(accent, backgrounds),
  };
}

function pageSurface(pageBg: string, dark: boolean) {
  if (dark) return mix(pageBg, WHITE, 0.12);
  return luminance(pageBg) > NEARLY_WHITE ? mix(pageBg, BLACK, 0.05) : WHITE;
}

interface Drawing {
  image: string;
  worst: string;
}

export function pagePalette(pageBg: string, accent: string, drawing?: Drawing) {
  const dark = prefersLight(pageBg);
  const stops = drawing ? [pageBg, drawing.worst] : [pageBg];
  return palette({
    background: drawing ? `${drawing.image},${pageBg}` : pageBg,
    edge: pageBg,
    stops,
    fg: readable(dark ? LIGHT_TEXT : DARK_TEXT, stops),
    muted: dark ? '#ABA9B5' : '#5E5C66',
    surface: pageSurface(pageBg, dark),
    border: dark ? 'rgba(255,255,255,.1)' : 'rgba(0,0,0,.09)',
    accent,
  });
}

const PHOTO_BASE = '#1B1A1F';

interface Paint {
  stops: readonly [string, ...string[]];
  background: string;
  dark: boolean;
  accent: string;
  textOver: readonly string[];
}

function paint({ stops, background, dark, accent, textOver }: Paint) {
  const [from] = stops;
  const fg = readable(dark ? PAINTED_LIGHT_TEXT : DARK_TEXT, textOver);
  return palette({
    background,
    edge: from,
    stops,
    fg,
    muted: mix(fg, from, dark ? 0.16 : 0.26),
    surface: mix(from, WHITE, dark ? 0.09 : 0.6),
    border: dark ? 'rgba(255,255,255,.18)' : 'rgba(0,0,0,.1)',
    accent,
  });
}

function paintedPalette(from: string, to: string, background: string, accent: string) {
  const stops = [from, ...GRADIENT_SAMPLES.map((at) => mix(from, to, at))] as const;
  return paint({ stops, background, dark: prefersLight(from), accent, textOver: [from] });
}

const SHADES = [0, 25, 45, 65] as const satisfies readonly Mare['overlay'][];

const shadeLevels = (chosen: Mare['overlay']) => SHADES.filter((level) => level >= chosen);

interface MareLook {
  overlay: Mare['overlay'];
  palette: ReturnType<typeof pagePalette>;
}

const mareLooks = new Map<string, MareLook>();

const mareLook = (mare: Mare, accent: string) =>
  remember(mareLooks, [accent, mare.overlay, mare.background, ...mare.colors].join(), () =>
    shadeForText(mare, accent),
  );

export const mareOverlay = (mare: Mare, accent: string) => mareLook(mare, accent).overlay;

function shadeForText(mare: Mare, accent: string): MareLook {
  let look: MareLook | undefined;
  for (const overlay of shadeLevels(mare.overlay)) {
    const [from, ...rest] = [mare.background, ...mare.colors, WHITE].map((color) =>
      mix(color, BLACK, overlay / 100),
    );
    const stops = [from ?? BLACK, ...rest] as const;
    const light = prefersLight(stops[0]);
    for (const dark of [light, !light]) {
      look = {
        overlay,
        palette: paint({ stops, background: stops[0], dark, accent, textOver: stops }),
      };
      if (everyTextReadable(look.palette)) return look;
    }
  }
  return look ?? { overlay: mare.overlay, palette: pagePalette(mare.background, accent) };
}

function gradient(from: string, to: string, angle: number | 'radial') {
  return angle === 'radial'
    ? `radial-gradient(circle at 30% 20%,${from},${to})`
    : `linear-gradient(${String(angle)}deg,${from},${to})`;
}

function everyTextReadable(palette: ReturnType<typeof pagePalette>) {
  return [...palette.stops, palette.surface, palette.tint].every((background) =>
    [palette.fg, palette.muted, palette.accentText].every(
      (text) => contrast(text, background) >= TEXT_CONTRAST,
    ),
  );
}

function effectPalette(pattern: Pattern, pageBg: string, accent: string) {
  const dark = prefersLight(pageBg);
  const { ink, weight, image } = effectPaint(pattern, accent, dark);
  const drawn = pagePalette(pageBg, accent, { image, worst: mix(pageBg, ink, weight) });
  return everyTextReadable(drawn) ? drawn : pagePalette(pageBg, accent);
}

export function sectionPalette(background: Background, pageBg: string, accent: string) {
  if (background.type === 'tema') return pagePalette(pageBg, accent);
  if (background.type === 'efeito') return effectPalette(background.pattern, pageBg, accent);
  if (background.type === 'mare') return mareLook(background, accent).palette;
  if (background.type === 'cor' || background.type === 'imagem') {
    const color = background.type === 'cor' ? background.color : PHOTO_BASE;
    return paintedPalette(color, color, color, accent);
  }
  const { from, angle } = background;
  const text = readable(prefersLight(from) ? PAINTED_LIGHT_TEXT : DARK_TEXT, [from]);
  const to = gradientEnd(from, background.to, text);
  return paintedPalette(from, to, gradient(from, to, angle), accent);
}

export const mareSwatch = (colors: readonly string[]) =>
  `linear-gradient(135deg,${colors.join(',')})`;

type Palette = ReturnType<typeof pagePalette>;

const GOLD = '#FFD25A';
const PLAY_DARK = { paper: '#1E1D27', lilac: '#2A2935', shade: '#24232C' };
const PLAY_LIGHT = { paper: WHITE, lilac: '#F1EEFF', shade: '#ECE9E3' };
const WHEEL_GOLD = 0.45;
const COMPARE_GOLD = 0.5;

const playTones = (palette: Palette) => (prefersLight(palette.fg) ? PLAY_LIGHT : PLAY_DARK);

export function wheelPaint(palette: Palette, accent: string) {
  const tones = playTones(palette);
  const fills = [accent, tones.paper, mix(accent, GOLD, WHEEL_GOLD), tones.lilac];
  const inks = [onColor(accent), palette.fg, DARK_TEXT, palette.fg];
  return fills.map((fill, index) => ({
    fill,
    ink: readable(inks[index] ?? palette.fg, [fill]),
  }));
}

const TAG_GOLD = 0.6;

export function tagPaint(palette: Palette, accent: string, pageBg: string) {
  const gold = mix(accent, GOLD, TAG_GOLD);
  return [
    { fill: accent, ink: onColor(accent) },
    { fill: palette.fg, ink: readable(pageBg, [palette.fg]) },
    { fill: gold, ink: readable(DARK_TEXT, [gold]) },
    { fill: palette.surface, ink: palette.fg },
  ];
}

export function comparePaint(palette: Palette, accent: string) {
  const { shade } = playTones(palette);
  const goldInk = onColor(accent);
  return {
    shade,
    shadeInk: readable(palette.fg, [shade, palette.surface]),
    gold: gradientEnd(accent, mix(accent, GOLD, COMPARE_GOLD), goldInk),
    goldInk,
  };
}

export function previewPaint(background: Background, pageBg: string, accent: string) {
  if (background.type === 'mare') return mareSwatch(background.colors.slice(0, 4));
  if (background.type !== 'efeito') return sectionPalette(background, pageBg, accent).background;
  const { thumb } = effectPaint(background.pattern, accent, prefersLight(pageBg));
  return `${thumb},${pageBg}`;
}
