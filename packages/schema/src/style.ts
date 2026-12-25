import { z } from 'zod';
import { color } from './fields.ts';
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

type RangeName = keyof typeof STYLE_RANGES;

const span = (name: RangeName) => z.int().min(STYLE_RANGES[name].min).max(STYLE_RANGES[name].max);

const RGBA = /^rgba\((\d{1,3}), ?(\d{1,3}), ?(\d{1,3}), ?(0|1|0?\.\d{1,3})\)$/;

const MAX_CHANNEL = 255;

const channelsOf = (value: string) => RGBA.exec(value)?.slice(1, 5).map(Number) ?? [];

const rgba = z
  .string()
  .regex(RGBA)
  .refine((value) => {
    const [red = 0, green = 0, blue = 0, alpha = 0] = channelsOf(value);
    return [red, green, blue].every((channel) => channel <= MAX_CHANNEL) && alpha <= 1;
  }, 'is not a valid rgba color')
  .transform((value) => `rgba(${channelsOf(value).join(', ')})`);

export const styleColor = z.union([color, rgba]);

const stop = z.strictObject({ color: styleColor, position: span('position') });

const stops = z
  .array(stop)
  .min(STYLE_RANGES.stops.min)
  .max(STYLE_RANGES.stops.max)
  .refine(
    (list) => list.every((entry, index) => entry.position >= (list[index - 1]?.position ?? 0)),
    'has stops out of order',
  );

const fill = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('solid'), color: styleColor }),
  z.strictObject({ type: z.literal('linear'), angle: span('angle'), stops }),
  z.strictObject({
    type: z.literal('radial'),
    shape: z.enum(STYLE_RADIAL_SHAPES),
    x: span('position'),
    y: span('position'),
    stops,
  }),
  z.strictObject({
    type: z.literal('conic'),
    angle: span('angle'),
    x: span('position'),
    y: span('position'),
    stops,
  }),
]);

const glass = z.strictObject({
  blur: span('glassBlur'),
  saturation: span('glassSaturation'),
  tint: color,
  opacity: span('glassOpacity'),
  highlight: z.boolean(),
});

const rawShadow = z.strictObject({
  x: span('shadowOffset'),
  y: span('shadowOffset'),
  blur: span('shadowBlur'),
  spread: span('shadowSpread'),
  color: styleColor,
  inset: z.boolean(),
});

export type StyleShadow = z.infer<typeof rawShadow>;

const offsetOf = (shadow: StyleShadow) => Math.max(Math.abs(shadow.x), Math.abs(shadow.y));

export const shadowReach = (shadow: StyleShadow) => offsetOf(shadow) + shadow.spread + shadow.blur;

const shadow = rawShadow.refine(
  (value) => value.inset || shadowReach(value) <= STYLE_SHADOW_REACH.outer,
  'casts a hard shadow too far from the element',
);

const textShadow = shadow.refine(
  (value) => !value.inset || shadowReach(value) <= STYLE_SHADOW_REACH.inset,
  'paints an inset shadow too deep into the element',
);

const border = z.strictObject({
  width: span('borderWidth'),
  style: z.enum(STYLE_BORDER_STYLES),
  color: styleColor,
});

const corners = (reach: RangeName, pill: boolean) => {
  const corner = pill ? z.union([span(reach), z.literal('pill')]) : span(reach);
  return z.strictObject({
    topLeft: corner.optional(),
    topRight: corner.optional(),
    bottomRight: corner.optional(),
    bottomLeft: corner.optional(),
  });
};

const roundedRadius = corners('radius', false);
const pillRadius = corners('radius', true);
const titleRadius = corners('titleRadius', false);

const visualFilter = z.strictObject({
  blur: span('blur').optional(),
  brightness: span('brightness').optional(),
  contrast: span('contrast').optional(),
  saturate: span('saturate').optional(),
  grayscale: span('grayscale').optional(),
});

const transform = z.strictObject({
  scale: span('contentScale').optional(),
  translateX: span('contentTranslate').optional(),
  translateY: span('contentTranslate').optional(),
});

const FULL_SCALE = 100;

const imageTransform = z
  .strictObject({
    rotate: span('rotate').optional(),
    scale: span('scale').optional(),
  })
  .refine(
    ({ rotate, scale }) => rotate === undefined || (scale ?? FULL_SCALE) <= FULL_SCALE,
    'enlarges a rotated image',
  );

const animation = z
  .strictObject({ preset: z.enum(STYLE_ANIMATION_IDS), duration: z.int() })
  .refine(({ preset, duration }) => {
    const range = isContinuous(preset)
      ? STYLE_RANGES.continuousDuration
      : STYLE_RANGES.onceDuration;
    return duration >= range.min && duration <= range.max;
  }, 'has a duration out of range for its preset');

const fits = (value: object) => jsonBytes(value) <= LIMITS.styleElementBytes;

const TOO_LARGE = 'is too large';

const CALM_ANIMATIONS: readonly AnimationPreset[] = STYLE_ANIMATIONS.calm;

const STEADY_ANIMATIONS: readonly AnimationPreset[] = STYLE_ANIMATIONS.steady;

const calmAnimation = animation.refine(
  ({ preset }) => CALM_ANIMATIONS.includes(preset),
  'moves or brightens the element that holds the text',
);

const steadyAnimation = animation.refine(
  ({ preset }) => STEADY_ANIMATIONS.includes(preset),
  'brightens the element that holds the text',
);

const paintOf = <S extends z.ZodType, R extends z.ZodType>(shadows: S, radius: R) => ({
  background: z.array(fill).min(STYLE_RANGES.layers.min).max(STYLE_RANGES.layers.max).optional(),
  glass: glass.optional(),
  shadows: z.array(shadows).max(STYLE_RANGES.shadows.max).optional(),
  border: border.optional(),
  radius: radius.optional(),
});

const imagePaint = paintOf(shadow, pillRadius);

const framePaint = paintOf(textShadow, roundedRadius);

export const elementStyle = z
  .strictObject({
    ...imagePaint,
    opacity: span('opacity').optional(),
    filter: visualFilter.optional(),
    transform: imageTransform.optional(),
    blend: z.enum(STYLE_BLEND_MODES).optional(),
    animation: animation.optional(),
  })
  .refine(fits, TOO_LARGE);

const overlayPaint = {
  background: framePaint.background,
  glass: framePaint.glass,
  shadows: framePaint.shadows,
  border: framePaint.border,
};

const backgroundStyle = z
  .strictObject({
    ...overlayPaint,
    opacity: span('opacity').optional(),
    animation: calmAnimation.optional(),
  })
  .refine(fits, TOO_LARGE);

export const STYLE_LINE_GAP = 16;

interface Spent {
  shadows?: readonly StyleShadow[] | undefined;
  transform?: { translateY?: number | undefined } | undefined;
}

const gapSpent = ({ shadows = [], transform: moved }: Spent) =>
  Math.abs(moved?.translateY ?? 0) +
  Math.max(0, ...shadows.filter((value) => !value.inset).map(shadowReach));

const contentStyle = <R extends z.ZodType>(radius: R) =>
  z
    .strictObject({
      ...paintOf(textShadow, radius),
      opacity: span('contentOpacity').optional(),
      transform: transform.optional(),
      animation: steadyAnimation.optional(),
    })
    .refine(fits, TOO_LARGE);

const lineStyle = <R extends z.ZodType>(radius: R) =>
  contentStyle(radius).refine(
    (value) => gapSpent(value) <= STYLE_LINE_GAP,
    'moves or casts a shadow into the next line',
  );

const frameStyle = z
  .strictObject({
    ...framePaint,
    opacity: span('contentOpacity').optional(),
    animation: calmAnimation.optional(),
  })
  .refine(fits, TOO_LARGE);

const continuousCount = (style: Partial<Record<StyleTarget, ElementStyle | undefined>>) =>
  STYLE_TARGETS.filter((target) => {
    const preset = style[target]?.animation?.preset;
    return preset !== undefined && isContinuous(preset);
  }).length;

type Faded = Partial<
  Record<'section' | 'card' | 'button' | 'title', { opacity?: number | undefined } | undefined>
>;

const FADED_TARGETS = ['card', 'button', 'title'] as const;

const MIN_TEXT_VISIBILITY = STYLE_RANGES.contentOpacity.min * 100;

const fadesTooMuch = (style: Faded) =>
  FADED_TARGETS.some(
    (target) =>
      (style.section?.opacity ?? 100) * (style[target]?.opacity ?? 100) < MIN_TEXT_VISIBILITY,
  );

export const sectionStyle = z
  .strictObject({
    section: frameStyle.optional(),
    background: backgroundStyle.optional(),
    card: contentStyle(roundedRadius).optional(),
    button: lineStyle(pillRadius).optional(),
    title: lineStyle(titleRadius).optional(),
    image: elementStyle.optional(),
  })
  .refine(
    (style) => continuousCount(style) <= STYLE_MAX_CONTINUOUS,
    'has more than one continuous animation',
  )
  .refine((style) => !fadesTooMuch(style), 'fades the content too much');

export type ElementStyle = z.infer<typeof elementStyle> & {
  transform?: z.infer<typeof transform> | undefined;
};
export type SectionStyle = z.infer<typeof sectionStyle>;
export type StyleTarget = (typeof STYLE_TARGETS)[number];
export type StyleFill = z.infer<typeof fill>;
export type StyleGlass = z.infer<typeof glass>;

interface Styled {
  style?: SectionStyle | undefined;
}

const styleBytes = (section: Styled) =>
  section.style === undefined ? 0 : jsonBytes(section.style);

export const styleBytesTotal = (sections: readonly Styled[]) =>
  sections.reduce((total, section) => total + styleBytes(section), 0);

const styleOf = (section: unknown) =>
  typeof section === 'object' && section !== null && 'style' in section ? section.style : undefined;

export function styleOverBudget(site: unknown): boolean {
  if (typeof site !== 'object' || site === null || !('sections' in site)) return false;
  if (!Array.isArray(site.sections)) return false;
  const total = site.sections
    .map(styleOf)
    .reduce<number>((sum, style) => sum + (style === undefined ? 0 : jsonBytes(style)), 0);
  return total > LIMITS.styleBytes;
}

const ALPHA = /^rgba\(\d{1,3}, ?\d{1,3}, ?\d{1,3}, ?([0-9.]+)\)$/;
const FULL_OPACITY = 100;
const SURFACE_TARGETS = ['section', 'card', 'button', 'title'] as const;

function hasAlpha(value: unknown): boolean {
  if (typeof value === 'string') return Number(ALPHA.exec(value)?.[1] ?? 1) < 1;
  if (typeof value !== 'object' || value === null) return false;
  return Object.values(value).some(hasAlpha);
}

type Surface = { background?: unknown; glass?: unknown; opacity?: number | undefined } | undefined;

const translucentSurface = (surface: Surface) =>
  surface !== undefined &&
  (surface.glass !== undefined ||
    (surface.opacity ?? FULL_OPACITY) < FULL_OPACITY ||
    hasAlpha(surface.background));

export const styleHidesDecorations = (style: SectionStyle | undefined) =>
  style?.background !== undefined ||
  SURFACE_TARGETS.some((target) => translucentSurface(style?.[target]));
