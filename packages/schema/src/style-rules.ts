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
