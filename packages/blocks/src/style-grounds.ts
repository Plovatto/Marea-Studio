import { remember, STYLE_RANGES, TEXT_CONTRAST } from '@marea/schema/values';
import type { StyleFill, StyleGlass } from '@marea/schema';
import { GROUNDS_FLOOR, groundsPalette } from './colors.ts';
import { paletteVariables } from './theme.ts';
import {
  BLACK,
  hexOf,
  middleOf,
  mixRgb,
  ratioOf,
  rgbOf,
  spread,
  toneOf,
  WHITE,
  type Rgb,
  type Tone,
} from './style-tone.ts';

const REPORTED = 48;
const BACKS = 4;
const PALETTE_GROUNDS = 6;
const GLASS_STEP = 10;
const SCRIM_STEP = 5;
const FADE_STEP = 5;
const FULL = 100;

interface Quality {
  kept: number;
  samples: readonly number[];
}

const COARSE: Quality = { kept: 16, samples: [0, 0.25, 0.5, 0.75] };

const FINE: Quality = {
  kept: 48,
  samples: Array.from({ length: 12 }, (_, index) => index / 12),
};
const PURE_INKS = [WHITE, BLACK];

export type Look = ReturnType<typeof groundsPalette>['palette'];

export interface Veil {
  fade: number;
  back: readonly Rgb[];
}

export const veilOf = (fade: number, back: readonly Rgb[]): Veil => ({
  fade,
  back: spread(back, BACKS),
});

const blend = (from: Tone, to: Tone, at: number): Tone => ({
  rgb: mixRgb(from.rgb, to.rgb, at),
  alpha: from.alpha + (to.alpha - from.alpha) * at,
});

function tonesOf(fill: StyleFill, samples: readonly number[]): Tone[] {
  if (fill.type === 'solid') return [toneOf(fill.color)];
  const tones = fill.stops.map((stop) => toneOf(stop.color));
  return tones.flatMap((tone, index) => {
    const next = tones[index + 1];
    return next ? samples.map((at) => blend(tone, next, at)) : [tone];
  });
}

function over(grounds: readonly Rgb[], fills: readonly StyleFill[], quality: Quality): Rgb[] {
  let current = [...grounds];
  for (const fill of fills.toReversed()) {
    const tones = tonesOf(fill, quality.samples);
    current = spread(
      current.flatMap((ground) => tones.map((tone) => mixRgb(ground, tone.rgb, tone.alpha))),
      quality.kept,
    );
  }
  return current;
}

const through = (veil: Veil, ink: Rgb, own: Rgb, rest: (ink: Rgb, own: Rgb) => number) => {
  const weight = veil.fade / FULL;
  return Math.min(
    ...veil.back.map((back) => rest(mixRgb(back, ink, weight), mixRgb(back, own, weight))),
  );
};

function seen(ink: Rgb, own: Rgb, veils: readonly Veil[], at: number): number {
  const veil = veils[at];
  if (!veil) return ratioOf(ink, own);
  return through(veil, ink, own, (nextInk, nextOwn) => seen(nextInk, nextOwn, veils, at + 1));
}

const keeps = (ink: Rgb, grounds: readonly Rgb[], veils: readonly Veil[], floor: number) =>
  grounds.every((own) => seen(ink, own, veils, 0) >= floor);

const FIXED_SLACK = 0.1;

const floorOf = (input: Settle, veils: readonly Veil[]) => {
  if (input.look === undefined) return GROUNDS_FLOOR;
  return veils.length === 0 ? TEXT_CONTRAST : TEXT_CONTRAST + FIXED_SLACK;
};

function scrimFill(level: number, dark: boolean): StyleFill {
  const channel = String(dark ? 0 : 255);
  return {
    type: 'solid',
    color: `rgba(${channel}, ${channel}, ${channel}, ${String(level / FULL)})`,
  };
}

export interface Settled {
  fills: StyleFill[];
  glass: { opacity: number; solid: string } | undefined;
  fade: number | undefined;
  grounds: Rgb[];
  look: Look;
  exact: boolean;
}

export interface Pair {
  ink: Rgb;
  own: Rgb;
}

export function defaultCards(look: Look): Rgb[] {
  const paper = paletteVariables(look)['--mb-paper'];
  return [look.surface, look.tint, typeof paper === 'string' ? paper : look.surface].map(rgbOf);
}

const cardPairs = (look: Look): Pair[] =>
  [look.fg, look.muted, look.accentText]
    .map((ink) => rgbOf(ink))
    .flatMap((ink) => defaultCards(look).map((own) => ({ ink, own })));

interface Settle {
  under: readonly Rgb[];
  back: readonly Rgb[];
  look: Look | undefined;
  pairs: readonly Pair[];
  plainCards: boolean;
  fills: readonly StyleFill[];
  glass: StyleGlass | undefined;
  fade: number | undefined;
  veils: readonly Veil[];
  accent: string;
  mode: 'paint' | 'content';
}

function glassLevels(glass: StyleGlass | undefined) {
  if (glass === undefined) return [undefined];
  const levels: number[] = [];
  for (let level = glass.opacity; level < STYLE_RANGES.glassOpacity.max; level += GLASS_STEP) {
    levels.push(level);
  }
  return [...levels, STYLE_RANGES.glassOpacity.max, FULL];
}

export function fadeLevels(fade: number | undefined) {
  if (fade === undefined || fade >= FULL) return [fade];
  const levels: number[] = [];
  for (let level = fade; level < FULL; level += FADE_STEP) levels.push(level);
  return [...levels, FULL];
}

const palettes = new Map<string, ReturnType<typeof groundsPalette>>();

function paletteOf(grounds: readonly Rgb[], accent: string) {
  const hexes = spread(grounds, PALETTE_GROUNDS).map(hexOf);
  return remember(palettes, `${accent}|${hexes.join()}`, () => groundsPalette(hexes, accent));
}

const SCRIM_LEVELS = Array.from(
  { length: FULL / SCRIM_STEP },
  (_, index) => (index + 1) * SCRIM_STEP,
);

interface Probe {
  fills: readonly StyleFill[];
  level: number | undefined;
  fade: number | undefined;
  painted: readonly Rgb[];
}

function groundsOf(input: Settle, probe: Probe, quality: Quality): Rgb[] {
  const { fade, painted } = probe;
  if (input.mode !== 'paint' || fade === undefined || fade >= FULL) return [...painted];
  return spread(
    input.under.flatMap((ground) => painted.map((own) => mixRgb(ground, own, fade / FULL))),
    quality.kept,
  );
}

function tintedUnder(input: Settle, level: number | undefined) {
  if (!input.glass || level === undefined) return [...input.under];
  const tint = toneOf(input.glass.tint).rgb;
  return input.under.map((ground) => mixRgb(ground, tint, level / FULL));
}

function verify(input: Settle, probe: Probe): Settled | undefined {
  const { fills, level, fade } = probe;
  const grounds = groundsOf(input, probe, COARSE);
  const veils =
    input.mode === 'content' && fade !== undefined && fade < FULL
      ? [veilOf(fade, input.back), ...input.veils]
      : input.veils;
  const fixed = input.look !== undefined;
  const floor = floorOf(input, veils);
  if (!fixed && !PURE_INKS.some((ink) => keeps(ink, grounds, veils, floor))) return undefined;
  const { palette: look, readable } = input.look
    ? { palette: input.look, readable: true }
    : paletteOf(grounds, input.accent);
  const inks = [look.fg, look.muted, look.accentText].map((ink) => toneOf(ink).rgb);
  const pairs = input.plainCards ? [...input.pairs, ...cardPairs(look)] : input.pairs;
  const pairsHold =
    veils.length === 0 ||
    pairs.every((pair) => seen(pair.ink, pair.own, veils, 0) >= TEXT_CONTRAST + FIXED_SLACK);
  if (!readable || !pairsHold || !inks.every((ink) => keeps(ink, grounds, veils, floor))) {
    return undefined;
  }
  const finer = groundsOf(input, { ...probe, painted: paintFor(input, fills, level, FINE) }, FINE);
  if (!inks.every((ink) => keeps(ink, finer, veils, floor))) return undefined;
  const glass =
    level === undefined
      ? undefined
      : { opacity: level, solid: hexOf(middleOf(tintedUnder(input, level))) };
  return { fills: [...fills], glass, fade, grounds: spread(finer, REPORTED), look, exact: true };
}

const paintFor = (
  input: Settle,
  fills: readonly StyleFill[],
  level: number | undefined,
  quality: Quality = COARSE,
) => over(tintedUnder(input, level), fills, quality);

function lowestScrim(input: Settle, dark: boolean, last: number | undefined) {
  const fade = input.fade === undefined ? undefined : FULL;
  const test = (level: number) => {
    const fills = [scrimFill(level, dark), ...input.fills];
    return verify(input, { fills, level: last, fade, painted: paintFor(input, fills, last) });
  };
  let low = 0;
  let high = SCRIM_LEVELS.length - 1;
  let best: { level: number; settled: Settled } | undefined;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const level = SCRIM_LEVELS[middle] ?? FULL;
    const settled = test(level);
    if (settled) {
      best = { level, settled };
      high = middle - 1;
    } else {
      low = middle + 1;
    }
  }
  return best;
}

function forced(input: Settle): Settled {
  const fills = [scrimFill(FULL, true), ...input.fills];
  return {
    fills,
    glass: undefined,
    fade: FULL,
    grounds: [BLACK],
    look: groundsPalette(['#000000'], input.accent).palette,
    exact: false,
  };
}

function steady(input: Settle, look: Look): Settled {
  const painted = [...input.under];
  for (const fade of fadeLevels(input.fade)) {
    const found = verify(input, { fills: [], level: undefined, fade, painted });
    if (found) return found;
  }
  return { fills: [], glass: undefined, fade: FULL, grounds: painted, look, exact: false };
}

const settled = new Map<string, Settled>();

const keyOf = (input: Settle) =>
  JSON.stringify([
    input.under.map((ground) => ground.map(Math.round)),
    input.back.map((ground) => ground.map(Math.round)),
    input.look && [input.look.fg, input.look.muted, input.look.accentText],
    input.pairs,
    input.plainCards,
    input.fills,
    input.glass,
    input.fade,
    input.veils,
    input.accent,
    input.mode,
  ]);

export const settle = (input: Settle) => remember(settled, keyOf(input), () => search(input));

function search(input: Settle): Settled {
  if (input.look) return steady(input, input.look);
  const fades = fadeLevels(input.fade);
  const levels = glassLevels(input.glass);
  for (const level of levels) {
    const painted = paintFor(input, input.fills, level);
    for (const fade of fades) {
      const found = verify(input, { fills: input.fills, level, fade, painted });
      if (found) return found;
    }
  }
  const last = levels.at(-1);
  const options = [true, false]
    .map((dark) => lowestScrim(input, dark, last))
    .filter((option) => option !== undefined);
  const [best] = options.toSorted((first, second) => first.level - second.level);
  return best?.settled ?? forced(input);
}
