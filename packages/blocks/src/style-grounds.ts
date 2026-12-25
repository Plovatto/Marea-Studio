import {
  contrast,
  STYLE_RANGES,
  worstContrast,
  type StyleFill,
  type StyleGlass,
} from '@marea/schema';
import { GROUNDS_FLOOR, groundsPalette, luminance, middleGround, mix } from './colors.ts';

const MAX_GROUNDS = 48;
const GLASS_STEP = 5;
const SCRIM_STEP = 5;
const FULL = 100;
const SAMPLES = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875];
const HEX_DIGITS = 16;
const PURE_INKS = ['#FFFFFF', '#000000'];

interface Tone {
  hex: string;
  alpha: number;
}

export type Look = ReturnType<typeof groundsPalette>['palette'];

const channelHex = (channel: number) => channel.toString(HEX_DIGITS).padStart(2, '0');

function toneOf(value: string): Tone {
  if (value.startsWith('#')) return { hex: value.toUpperCase(), alpha: 1 };
  const [red = 0, green = 0, blue = 0, alpha = 1] = value
    .slice(value.indexOf('(') + 1, -1)
    .split(',')
    .map(Number);
  return { hex: `#${[red, green, blue].map(channelHex).join('')}`.toUpperCase(), alpha };
}

const blend = (from: Tone, to: Tone, at: number): Tone => ({
  hex: mix(from.hex, to.hex, at),
  alpha: from.alpha + (to.alpha - from.alpha) * at,
});

function tonesOf(fill: StyleFill): Tone[] {
  if (fill.type === 'solid') return [toneOf(fill.color)];
  const tones = fill.stops.map((stop) => toneOf(stop.color));
  return tones.flatMap((tone, index) => {
    const next = tones[index + 1];
    return next ? SAMPLES.map((at) => blend(tone, next, at)) : [tone];
  });
}

function thin(grounds: readonly string[]): string[] {
  const unique = [...new Set(grounds)];
  if (unique.length <= MAX_GROUNDS) return unique;
  const sorted = unique.toSorted((first, second) => luminance(first) - luminance(second));
  return Array.from(
    { length: MAX_GROUNDS },
    (_, index) => sorted[Math.round((index * (sorted.length - 1)) / (MAX_GROUNDS - 1))],
  ).filter((ground) => ground !== undefined);
}

function over(grounds: readonly string[], fills: readonly StyleFill[]): string[] {
  let current = [...grounds];
  for (const fill of fills.toReversed()) {
    const tones = tonesOf(fill);
    current = thin(
      current.flatMap((ground) => tones.map((tone) => mix(ground, tone.hex, tone.alpha))),
    );
  }
  return current;
}

interface Tint {
  color: string;
  opacity: number;
}

interface Stack {
  fills: readonly StyleFill[];
  tint: Tint | undefined;
  fade: number | undefined;
}

const tinted = (under: readonly string[], tint: Tint | undefined) =>
  tint ? under.map((ground) => mix(ground, tint.color, tint.opacity / FULL)) : [...under];

function paintOver(under: readonly string[], stack: Stack): string[] {
  const painted = over(tinted(under, stack.tint), stack.fills);
  const { fade } = stack;
  if (fade === undefined || fade >= FULL) return painted;
  return thin(under.flatMap((ground) => painted.map((own) => mix(ground, own, fade / FULL))));
}

function fadeKeepsText(
  under: readonly string[],
  grounds: readonly string[],
  look: Look,
  fade: number,
) {
  const at = fade / FULL;
  return [look.fg, look.muted, look.accentText].every((ink) =>
    under.every((back) =>
      grounds.every((own) => contrast(mix(back, ink, at), mix(back, own, at)) >= GROUNDS_FLOOR),
    ),
  );
}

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
  grounds: string[];
  look: Look;
}

interface Settle {
  under: readonly string[];
  fills: readonly StyleFill[];
  glass: StyleGlass | undefined;
  fade: number | undefined;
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

function attempt(
  input: Settle,
  fills: readonly StyleFill[],
  level: number | undefined,
  fade: number | undefined,
): Settled | undefined {
  const tint =
    input.glass && level !== undefined ? { color: input.glass.tint, opacity: level } : undefined;
  const grounds = paintOver(input.under, {
    fills,
    tint,
    fade: input.mode === 'paint' ? fade : undefined,
  });
  if (PURE_INKS.every((ink) => worstContrast(ink, grounds) < GROUNDS_FLOOR)) return undefined;
  const { palette: look, readable } = groundsPalette(grounds, input.accent);
  const fades = input.mode === 'content' && fade !== undefined && fade < FULL;
  if (!readable || (fades && !fadeKeepsText(input.under, grounds, look, fade))) return undefined;
  return {
    fills: [...fills],
    glass:
      level === undefined
        ? undefined
        : { opacity: level, solid: middleGround(tinted(input.under, tint)) },
    fade,
    grounds,
    look,
  };
}

const SCRIMS = Array.from(
  { length: FULL / SCRIM_STEP },
  (_, index) => (index + 1) * SCRIM_STEP,
).flatMap((level) => [scrimFill(level, true), scrimFill(level, false)]);

export function settle(input: Settle): Settled {
  const fades = input.fade !== undefined && input.fade < FULL ? [input.fade, FULL] : [input.fade];
  const levels = glassLevels(input.glass);
  const last = levels.at(-1);
  for (const fade of fades) {
    for (const level of levels) {
      const found = attempt(input, input.fills, level, fade);
      if (found) return found;
    }
    for (const scrim of SCRIMS) {
      const found = attempt(input, [scrim, ...input.fills], last, fade);
      if (found) return found;
    }
  }
  const black = scrimFill(FULL, true);
  return (
    attempt(input, [black, ...input.fills], last, FULL) ?? {
      fills: [black, ...input.fills],
      glass: undefined,
      fade: FULL,
      grounds: ['#000000'],
      look: groundsPalette(['#000000'], input.accent).palette,
    }
  );
}
