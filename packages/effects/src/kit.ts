import { contrast, type AnimationPreset, type SectionStyle, type StyleFill } from '@marea/schema';
import { EFFECT_INTENSITIES, type EffectIntensity } from './ids.ts';

export interface EffectColors {
  accent: string;
  accent2: string;
  surface: string;
  ink: string;
}

export interface Ctx {
  colors: EffectColors;
  level: 0 | 1 | 2;
}

export type Build = (ctx: Ctx) => SectionStyle;

export type Triple<T> = readonly [T, T, T];

export const levelOf = (intensity: EffectIntensity): Ctx['level'] =>
  EFFECT_INTENSITIES.indexOf(intensity) as Ctx['level'];

export const by = <T>(ctx: Ctx, values: Triple<T>): T => values[ctx.level];

const WHITE = '#FFFFFF';
const BLACK = '#000000';
const LIGHT_INK = '#F9FAFB';
const DARK_INK = '#111827';

const START_OF_CHANNELS = [1, 3, 5] as const;

const channelsOf = (hex: string) =>
  START_OF_CHANNELS.map((start) => Number.parseInt(hex.slice(start, start + 2), 16));

export const alpha = (hex: string, opacity: number) => {
  const [red, green, blue] = channelsOf(hex);
  const value = Math.min(1, Math.max(0, Math.round(opacity * 100) / 100));
  return `rgba(${String(red)}, ${String(green)}, ${String(blue)}, ${String(value)})`;
};

export const colorsOf = (theme: {
  pageBg: string;
  accent: string;
  accent2: string;
}): EffectColors => ({
  accent: theme.accent,
  accent2: theme.accent2,
  surface: theme.pageBg,
  ink: contrast(theme.pageBg, DARK_INK) >= contrast(theme.pageBg, LIGHT_INK) ? DARK_INK : LIGHT_INK,
});

export const white = (opacity: number) => alpha(WHITE, opacity);

export const black = (opacity: number) => alpha(BLACK, opacity);

type Stop = readonly [color: string, position: number];

const stopsOf = (stops: readonly Stop[]) => stops.map(([color, position]) => ({ color, position }));

export const solid = (color: string): StyleFill => ({ type: 'solid', color });

export const linear = (angle: number, ...stops: Stop[]): StyleFill => ({
  type: 'linear',
  angle,
  stops: stopsOf(stops),
});

export const radial = (x: number, y: number, ...stops: Stop[]): StyleFill => ({
  type: 'radial',
  shape: 'circle',
  x,
  y,
  stops: stopsOf(stops),
});

export const conic = (angle: number, x: number, y: number, ...stops: Stop[]): StyleFill => ({
  type: 'conic',
  angle,
  x,
  y,
  stops: stopsOf(stops),
});

export const drop = (x: number, y: number, blur: number, spread: number, color: string) => ({
  x,
  y,
  blur,
  spread,
  color,
  inset: false,
});

export const inner = (x: number, y: number, blur: number, spread: number, color: string) => ({
  x,
  y,
  blur,
  spread,
  color,
  inset: true,
});

export const rounded = <T extends number | 'pill'>(value: T) => ({
  topLeft: value,
  topRight: value,
  bottomRight: value,
  bottomLeft: value,
});

export const edge = (width: number, color: string) => ({
  width,
  style: 'solid' as const,
  color,
});

export const glassOf = (
  blur: number,
  saturation: number,
  tint: string,
  opacity: number,
  highlight = true,
) => ({ blur, saturation, tint, opacity, highlight });

export const clear = (color: string) => alpha(color, 0);

export const slowly = (ctx: Ctx, preset: AnimationPreset, duration: number) =>
  ctx.level === 2 ? { animation: { preset, duration } } : {};

export const hardOutline = (ctx: Ctx, offset: number, radius: number) => ({
  background: [solid(ctx.colors.surface)],
  border: edge(2, ctx.colors.ink),
  shadows: [drop(offset, offset, 0, 0, ctx.colors.ink)],
  radius: rounded(radius),
});
