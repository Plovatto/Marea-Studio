import { contrastOfLuminances, luminanceOf } from '@marea/schema/values';

export type Rgb = readonly [number, number, number];

export interface Tone {
  rgb: Rgb;
  alpha: number;
}

const HEX_DIGITS = 16;
const SHADOW = 0.05;

export const WHITE: Rgb = [255, 255, 255];
export const BLACK: Rgb = [0, 0, 0];

export const rgbOf = (hex: string): Rgb => [
  Number.parseInt(hex.slice(1, 3), HEX_DIGITS),
  Number.parseInt(hex.slice(3, 5), HEX_DIGITS),
  Number.parseInt(hex.slice(5, 7), HEX_DIGITS),
];

const channelHex = (channel: number) =>
  Math.min(255, Math.max(0, Math.round(channel)))
    .toString(HEX_DIGITS)
    .padStart(2, '0');

export const hexOf = (rgb: Rgb) => `#${rgb.map(channelHex).join('').toUpperCase()}`;

export function toneOf(value: string): Tone {
  if (value.startsWith('#')) return { rgb: rgbOf(value), alpha: 1 };
  const [red = 0, green = 0, blue = 0, alpha = 1] = value
    .slice(value.indexOf('(') + 1, -1)
    .split(',')
    .map(Number);
  return { rgb: [red, green, blue], alpha };
}

export const mixRgb = (from: Rgb, to: Rgb, weight: number): Rgb => [
  from[0] + (to[0] - from[0]) * weight,
  from[1] + (to[1] - from[1]) * weight,
  from[2] + (to[2] - from[2]) * weight,
];

const lightOf = (rgb: Rgb) => luminanceOf(rgb[0], rgb[1], rgb[2]);

export const ratioOf = (first: Rgb, second: Rgb) =>
  contrastOfLuminances(lightOf(first), lightOf(second));

const keyOf = (rgb: Rgb) =>
  (Math.round(rgb[0]) << 16) | (Math.round(rgb[1]) << 8) | Math.round(rgb[2]);

export function spread(grounds: readonly Rgb[], max: number): Rgb[] {
  const seen = new Set<number>();
  const unique = grounds.filter((ground) => {
    const key = keyOf(ground);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (unique.length <= max) return unique;
  const keyed = unique
    .map((ground) => ({ ground, level: Math.log(lightOf(ground) + SHADOW) }))
    .toSorted((first, second) => first.level - second.level);
  const low = keyed[0]?.level ?? 0;
  const high = keyed.at(-1)?.level ?? 0;
  const picks = new Set<number>();
  let cursor = 0;
  for (let step = 0; step < max; step += 1) {
    const wanted = low + ((high - low) * step) / (max - 1);
    while (cursor < keyed.length - 1 && (keyed[cursor + 1]?.level ?? high) <= wanted) cursor += 1;
    const next = keyed[cursor + 1];
    const nearer = next && next.level - wanted < wanted - (keyed[cursor]?.level ?? 0);
    picks.add(nearer ? cursor + 1 : cursor);
  }
  return [...picks].map((index) => keyed[index]?.ground).filter((ground) => ground !== undefined);
}

export const middleOf = (grounds: readonly Rgb[]): Rgb => {
  const sorted = grounds.toSorted((first, second) => lightOf(first) - lightOf(second));
  return sorted[Math.floor(sorted.length / 2)] ?? BLACK;
};
