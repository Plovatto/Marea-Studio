import { z } from 'zod';
import { color } from './fields.ts';
import { LIMITS } from './limits.ts';
import { jsonBytes } from './size.ts';
import {
  STYLE_ANIMATION_IDS,
  STYLE_ANIMATIONS,
  STYLE_BLEND_MODES,
  STYLE_BORDER_STYLES,
  STYLE_MAX_CONTINUOUS,
  STYLE_RADIAL_SHAPES,
  STYLE_RANGES,
  STYLE_SHADOW_REACH,
  STYLE_TARGETS,
  isContinuous,
  type AnimationPreset,
  type RangeName,
} from './style-rules.ts';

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
