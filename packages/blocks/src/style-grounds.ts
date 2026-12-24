import {
  STYLE_RANGES,
  TEXT_CONTRAST,
  worstContrast,
  type StyleFill,
  type StyleGlass,
} from '@marea/schema';
import { luminance, mix, readable } from './colors.ts';

const MAX_GROUNDS = 24;
const GLASS_STEP = 5;
const SAMPLES = [0, 0.25, 0.5, 0.75];
const HEX_DIGITS = 16;

interface Tone {
  hex: string;
  alpha: number;
}

export interface Ink {
  fg: string;
  muted: string;
  accent: string;
}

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

export function over(grounds: readonly string[], fills: readonly StyleFill[]): string[] {
  let current = [...grounds];
  for (const fill of fills.toReversed()) {
    const tones = tonesOf(fill);
    current = thin(
      current.flatMap((ground) => tones.map((tone) => mix(ground, tone.hex, tone.alpha))),
    );
  }
  return current;
}

export function resolveGlass(glass: StyleGlass, parent: readonly string[], ink: string) {
  const shown = (opacity: number) => parent.map((ground) => mix(ground, glass.tint, opacity / 100));
  let { opacity } = glass;
  while (
    opacity < STYLE_RANGES.glassOpacity.max &&
    worstContrast(ink, shown(opacity)) < TEXT_CONTRAST
  ) {
    opacity = Math.min(STYLE_RANGES.glassOpacity.max, opacity + GLASS_STEP);
  }
  return { opacity, grounds: shown(opacity) };
}

export const inkOver = (ink: Ink, grounds: readonly string[]): Ink => ({
  fg: readable(ink.fg, grounds),
  muted: readable(ink.muted, grounds),
  accent: readable(ink.accent, grounds),
});

export const sameInk = (first: Ink, second: Ink) =>
  first.fg === second.fg && first.muted === second.muted && first.accent === second.accent;

export function middle(grounds: readonly string[]) {
  const sorted = grounds.toSorted((first, second) => luminance(first) - luminance(second));
  return sorted[Math.floor(sorted.length / 2)] ?? '#000000';
}
