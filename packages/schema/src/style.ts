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
  shadowOffset: { min: -100, max: 100 },
  shadowBlur: { min: 0, max: 200 },
  shadowSpread: { min: -50, max: 50 },
  borderWidth: { min: 0, max: 8 },
  radius: { min: 0, max: 64 },
  opacity: { min: 10, max: 100 },
  blur: { min: 0, max: 20 },
  brightness: { min: 50, max: 150 },
  contrast: { min: 50, max: 150 },
  saturate: { min: 0, max: 200 },
  grayscale: { min: 0, max: 100 },
  rotate: { min: -15, max: 15 },
  scale: { min: 80, max: 120 },
  translate: { min: -100, max: 100 },
  continuousDuration: { min: 2000, max: 30_000 },
  onceDuration: { min: 200, max: 2000 },
} as const;

export const STYLE_MAX_CONTINUOUS = 1;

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

const shadow = z.strictObject({
  x: span('shadowOffset'),
  y: span('shadowOffset'),
  blur: span('shadowBlur'),
  spread: span('shadowSpread'),
  color: styleColor,
  inset: z.boolean(),
});

const border = z.strictObject({
  width: span('borderWidth'),
  style: z.enum(STYLE_BORDER_STYLES),
  color: styleColor,
});

const corner = z.union([span('radius'), z.literal('pill')]);

const radius = z.strictObject({
  topLeft: corner.optional(),
  topRight: corner.optional(),
  bottomRight: corner.optional(),
  bottomLeft: corner.optional(),
});

const filter = z.strictObject({
  blur: span('blur').optional(),
  brightness: span('brightness').optional(),
  contrast: span('contrast').optional(),
  saturate: span('saturate').optional(),
  grayscale: span('grayscale').optional(),
});

const transform = z.strictObject({
  rotate: span('rotate').optional(),
  scale: span('scale').optional(),
  translateX: span('translate').optional(),
  translateY: span('translate').optional(),
});

const animation = z
  .strictObject({ preset: z.enum(STYLE_ANIMATION_IDS), duration: z.int() })
  .refine(({ preset, duration }) => {
    const range = isContinuous(preset)
      ? STYLE_RANGES.continuousDuration
      : STYLE_RANGES.onceDuration;
    return duration >= range.min && duration <= range.max;
  }, 'has a duration out of range for its preset');

export const elementStyle = z
  .strictObject({
    background: z.array(fill).min(STYLE_RANGES.layers.min).max(STYLE_RANGES.layers.max).optional(),
    glass: glass.optional(),
    shadows: z.array(shadow).max(STYLE_RANGES.shadows.max).optional(),
    border: border.optional(),
    radius: radius.optional(),
    opacity: span('opacity').optional(),
    filter: filter.optional(),
    transform: transform.optional(),
    blend: z.enum(STYLE_BLEND_MODES).optional(),
    animation: animation.optional(),
  })
  .refine((value) => jsonBytes(value) <= LIMITS.styleElementBytes, 'is too large');

const continuousCount = (style: Partial<Record<StyleTarget, ElementStyle | undefined>>) =>
  STYLE_TARGETS.filter((target) => {
    const preset = style[target]?.animation?.preset;
    return preset !== undefined && isContinuous(preset);
  }).length;

export const sectionStyle = z
  .strictObject({
    section: elementStyle.optional(),
    background: elementStyle.optional(),
    card: elementStyle.optional(),
    button: elementStyle.optional(),
    title: elementStyle.optional(),
    image: elementStyle.optional(),
  })
  .refine(
    (style) => continuousCount(style) <= STYLE_MAX_CONTINUOUS,
    'has more than one continuous animation',
  );

export type ElementStyle = z.infer<typeof elementStyle>;
export type SectionStyle = z.infer<typeof sectionStyle>;
export type StyleTarget = (typeof STYLE_TARGETS)[number];
export type StyleFill = z.infer<typeof fill>;
export type StyleGlass = z.infer<typeof glass>;

interface Styled {
  type: string;
  items: readonly unknown[];
  style?: SectionStyle | undefined;
}

const HERO_BUTTONS = 2;

export function glassWeight(section: Styled, target: StyleTarget) {
  if (target === 'card') return Math.max(1, section.items.length);
  if (target !== 'button') return 1;
  if (section.type === 'hero') return HERO_BUTTONS;
  return section.type === 'pricing' ? Math.max(1, section.items.length) : 1;
}

export const glassElements = (section: Styled) =>
  STYLE_TARGETS.reduce(
    (total, target) =>
      section.style?.[target]?.glass === undefined ? total : total + glassWeight(section, target),
    0,
  );

const styleBytes = (section: Pick<Styled, 'style'>) =>
  section.style === undefined ? 0 : jsonBytes(section.style);

export const glassTotal = (sections: readonly Styled[]) =>
  sections.reduce((total, section) => total + glassElements(section), 0);

export const styleBytesTotal = (sections: readonly Styled[]) =>
  sections.reduce((total, section) => total + styleBytes(section), 0);
