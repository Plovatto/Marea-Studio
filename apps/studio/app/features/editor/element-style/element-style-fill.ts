import { STYLE_RANGES, STYLE_RADIAL_SHAPES, type Site, type StyleFill } from '@marea/schema';
import type { Bounds } from './element-style-limits.ts';

export type FillType = StyleFill['type'];

export type Stops = Extract<StyleFill, { stops: unknown }>['stops'];

export const FILL_KEYS = {
  solid: 'fillSolid',
  linear: 'fillLinear',
  radial: 'fillRadial',
  conic: 'fillConic',
} as const satisfies Record<FillType, string>;

export const FILL_TYPES = Object.keys(FILL_KEYS) as FillType[];

const MIDDLE = 50;

const ANGLE = 135;

const toneOf = (fill: StyleFill | undefined, theme: Site['theme'], index: 0 | 1) => {
  if (fill?.type === 'solid') return index === 0 ? fill.color : theme.accent2;
  const stops = fill?.stops;
  return (
    stops?.[index === 0 ? 0 : stops.length - 1]?.color ??
    (index === 0 ? theme.accent : theme.accent2)
  );
};

const stopsOf = (from: StyleFill | undefined, theme: Site['theme']): Stops => [
  { color: toneOf(from, theme, 0), position: STYLE_RANGES.position.min },
  { color: toneOf(from, theme, 1), position: STYLE_RANGES.position.max },
];

export function fillOfType(
  type: FillType,
  from: StyleFill | undefined,
  theme: Site['theme'],
): StyleFill {
  if (type === 'solid') return { type, color: toneOf(from, theme, 0) };
  const stops = from && from.type !== 'solid' ? from.stops : stopsOf(from, theme);
  const angle = from && 'angle' in from ? from.angle : ANGLE;
  if (type === 'linear') return { type, angle, stops };
  const x = from && 'x' in from ? from.x : MIDDLE;
  const y = from && 'y' in from ? from.y : MIDDLE;
  if (type === 'radial') return { type, shape: 'circle', x, y, stops };
  return { type, angle, x, y, stops };
}

export const stopBounds = (stops: Stops, index: number): Bounds => ({
  min: stops[index - 1]?.position ?? STYLE_RANGES.position.min,
  max: stops[index + 1]?.position ?? STYLE_RANGES.position.max,
});

export function addStop(stops: Stops): Stops {
  if (stops.length >= STYLE_RANGES.stops.max) return stops;
  const last = stops.at(-1);
  const before = stops.at(-2);
  if (!last || !before) return stops;
  const position = Math.round((before.position + last.position) / 2);
  return stops.toSpliced(stops.length - 1, 0, { color: last.color, position });
}

export const removeStop = (stops: Stops, index: number): Stops =>
  stops.length <= STYLE_RANGES.stops.min ? stops : stops.toSpliced(index, 1);

export function withStops(fill: StyleFill, stops: Stops): StyleFill {
  return fill.type === 'solid' ? fill : { ...fill, stops };
}

export const patchStop = (stops: Stops, index: number, patch: Partial<Stops[number]>): Stops =>
  stops.map((stop, at) => (at === index ? { ...stop, ...patch } : stop));

export const withAngle = (fill: StyleFill, angle: number): StyleFill =>
  fill.type === 'linear' || fill.type === 'conic' ? { ...fill, angle } : fill;

export const withCenter = (fill: StyleFill, axis: 'x' | 'y', value: number): StyleFill => {
  if (fill.type !== 'radial' && fill.type !== 'conic') return fill;
  return axis === 'x' ? { ...fill, x: value } : { ...fill, y: value };
};

export const withShape = (
  fill: StyleFill,
  shape: (typeof STYLE_RADIAL_SHAPES)[number],
): StyleFill => (fill.type === 'radial' ? { ...fill, shape } : fill);

export const withColor = (fill: StyleFill, color: string): StyleFill =>
  fill.type === 'solid' ? { ...fill, color } : fill;

export const stopsIn = (fill: StyleFill): Stops => (fill.type === 'solid' ? [] : fill.stops);
