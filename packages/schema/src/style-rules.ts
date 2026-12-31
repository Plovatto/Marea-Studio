import { LIMITS } from './limits.ts';
import { jsonBytes } from './size.ts';

export const STYLE_TARGETS = ['section', 'background', 'card', 'button', 'title', 'image'] as const;

export const STYLE_BORDER_STYLES = ['solid', 'dashed', 'dotted', 'double'] as const;

export const STYLE_BLEND_MODES = [
  'multiply',
  'screen',
  'overlay',
  'soft-light',
  'hard-light',
  'darken',
  'lighten',
  'color-dodge',
  'color-burn',
] as const;

export const STYLE_RADIAL_SHAPES = ['circle', 'ellipse'] as const;

export const STYLE_ANIMATIONS = {
  continuous: ['float', 'pulse', 'sway', 'shimmer', 'gradient_shift'],
  once: ['fade_in', 'rise', 'pop'],
  calm: ['gradient_shift', 'fade_in'],
  steady: ['float', 'pulse', 'sway', 'gradient_shift', 'fade_in', 'rise', 'pop'],
} as const;

export const STYLE_ANIMATION_IDS = [
  ...STYLE_ANIMATIONS.continuous,
  ...STYLE_ANIMATIONS.once,
] as const;

export type AnimationPreset = (typeof STYLE_ANIMATION_IDS)[number];

const CONTINUOUS: readonly AnimationPreset[] = STYLE_ANIMATIONS.continuous;

export const isContinuous = (preset: AnimationPreset) => CONTINUOUS.includes(preset);

export const STYLE_RANGES = {
  layers: { min: 1, max: 3 },
  stops: { min: 2, max: 6 },
  position: { min: 0, max: 100 },
  angle: { min: 0, max: 360 },
  glassBlur: { min: 0, max: 24 },
  glassSaturation: { min: 50, max: 200 },
  glassOpacity: { min: 15, max: 90 },
  shadows: { min: 0, max: 4 },
  shadowOffset: { min: -16, max: 16 },
  shadowBlur: { min: 0, max: 64 },
  shadowSpread: { min: -50, max: 16 },
  borderWidth: { min: 0, max: 8 },
  radius: { min: 0, max: 64 },
  titleRadius: { min: 0, max: 12 },
  opacity: { min: 10, max: 100 },
  contentOpacity: { min: 40, max: 100 },
  blur: { min: 0, max: 20 },
  brightness: { min: 50, max: 150 },
  contrast: { min: 50, max: 150 },
  saturate: { min: 0, max: 200 },
  grayscale: { min: 0, max: 100 },
  rotate: { min: -5, max: 5 },
  scale: { min: 80, max: 120 },
  contentScale: { min: 80, max: 100 },
  contentTranslate: { min: -24, max: 24 },
  continuousDuration: { min: 2000, max: 30_000 },
  onceDuration: { min: 200, max: 2000 },
} as const;

export const STYLE_MAX_CONTINUOUS = 1;

export const STYLE_SHADOW_REACH = { outer: 16, inset: 4 } as const;

export type RangeName = keyof typeof STYLE_RANGES;

export type StyleTarget = (typeof STYLE_TARGETS)[number];

export const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export const ID_PATTERN = /^[a-z0-9]{10,24}$/;

export const RGBA_COLOR = /^rgba\((\d{1,3}), ?(\d{1,3}), ?(\d{1,3}), ?(0|1|0?\.\d{1,3})\)$/;

const MAX_CHANNEL = 255;

export function rgbaOf(value: string): string | undefined {
  const channels = RGBA_COLOR.exec(value)?.slice(1, 5).map(Number);
  if (channels === undefined) return undefined;
  const [red = 0, green = 0, blue = 0, alpha = 0] = channels;
  const fits = [red, green, blue].every((channel) => channel <= MAX_CHANNEL) && alpha <= 1;
  return fits ? `rgba(${channels.join(', ')})` : undefined;
}

export const FULL_SCALE = 100;

export const durationFits = (preset: AnimationPreset, duration: number) => {
  const range = isContinuous(preset) ? STYLE_RANGES.continuousDuration : STYLE_RANGES.onceDuration;
  return duration >= range.min && duration <= range.max;
};

export const elementFits = (value: object) => jsonBytes(value) <= LIMITS.styleElementBytes;

interface Reach {
  x: number;
  y: number;
  blur: number;
  spread: number;
}

export const shadowReach = (shadow: Reach) =>
  Math.max(Math.abs(shadow.x), Math.abs(shadow.y)) + shadow.spread + shadow.blur;

export const STYLE_LINE_GAP = 16;

interface Spent {
  shadows?: readonly (Reach & { inset: boolean })[] | undefined;
  transform?: { translateY?: number | undefined } | undefined;
}

export const gapSpent = ({ shadows = [], transform: moved }: Spent) =>
  Math.abs(moved?.translateY ?? 0) +
  Math.max(0, ...shadows.filter((value) => !value.inset).map(shadowReach));

type Animated = Partial<
  Record<StyleTarget, { animation?: { preset: AnimationPreset } | undefined } | undefined>
>;

export const continuousCount = (style: Animated) =>
  STYLE_TARGETS.filter((target) => {
    const preset = style[target]?.animation?.preset;
    return preset !== undefined && isContinuous(preset);
  }).length;

type Faded = Partial<
  Record<'section' | 'card' | 'button' | 'title', { opacity?: number | undefined } | undefined>
>;

const FADED_TARGETS = ['card', 'button', 'title'] as const;

const MIN_TEXT_VISIBILITY = STYLE_RANGES.contentOpacity.min * 100;

export const fadesTooMuch = (style: Faded) =>
  FADED_TARGETS.some(
    (target) =>
      (style.section?.opacity ?? 100) * (style[target]?.opacity ?? 100) < MIN_TEXT_VISIBILITY,
  );

const ALPHA = /^rgba\(\d{1,3}, ?\d{1,3}, ?\d{1,3}, ?([0-9.]+)\)$/;
const FULL_OPACITY = 100;
const SURFACE_TARGETS = ['section', 'card', 'button', 'title'] as const;

function hasAlpha(value: unknown): boolean {
  if (typeof value === 'string') return Number(ALPHA.exec(value)?.[1] ?? 1) < 1;
  if (typeof value !== 'object' || value === null) return false;
  return Object.values(value).some(hasAlpha);
}

type SurfaceStyle = Partial<Record<(typeof SURFACE_TARGETS)[number], Surface>> & {
  background?: unknown;
};

type Surface = { background?: unknown; glass?: unknown; opacity?: number | undefined } | undefined;

const translucentSurface = (surface: Surface) =>
  surface !== undefined &&
  (surface.glass !== undefined ||
    (surface.opacity ?? FULL_OPACITY) < FULL_OPACITY ||
    hasAlpha(surface.background));

export const styleHidesDecorations = (style: SurfaceStyle | undefined) =>
  style?.background !== undefined ||
  SURFACE_TARGETS.some((target) => translucentSurface(style?.[target]));
