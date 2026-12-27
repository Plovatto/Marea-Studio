import { LIMITS } from './limits.ts';
import { hasOnlyKeys, isRecord } from './object-shape.ts';
import { jsonBytes } from './size.ts';
import {
  continuousCount,
  fadesTooMuch,
  gapSpent,
  HEX_COLOR,
  isContinuous,
  shadowReach,
  STYLE_ANIMATION_IDS,
  STYLE_ANIMATIONS,
  STYLE_BLEND_MODES,
  STYLE_BORDER_STYLES,
  STYLE_LINE_GAP,
  STYLE_MAX_CONTINUOUS,
  STYLE_RADIAL_SHAPES,
  STYLE_RANGES,
  STYLE_SHADOW_REACH,
  type AnimationPreset,
  type RangeName,
} from './style-rules.ts';
import type { SectionStyle } from './style.ts';

type Read = (value: unknown) => unknown;

interface Field {
  read: Read;
  optional: boolean;
}

const required = (read: Read): Field => ({ read, optional: false });

const optional = (read: Read): Field => ({ read, optional: true });

const whole =
  (name: RangeName): Read =>
  (value) =>
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= STYLE_RANGES[name].min &&
    value <= STYLE_RANGES[name].max
      ? value
      : undefined;

const oneOf =
  (list: readonly unknown[]): Read =>
  (value) =>
    list.includes(value) ? value : undefined;

const flag: Read = (value) => (typeof value === 'boolean' ? value : undefined);

const firstOf =
  (...reads: Read[]): Read =>
  (value) => {
    for (const read of reads) {
      const found = read(value);
      if (found !== undefined) return found;
    }
    return undefined;
  };

function shape(
  fields: Readonly<Record<string, Field>>,
  holds: (out: never) => boolean = () => true,
): Read {
  const names = Object.keys(fields);
  return (value) => {
    if (!isRecord(value) || !hasOnlyKeys(value, names)) return undefined;
    const out: Record<string, unknown> = {};
    for (const [name, field] of Object.entries(fields)) {
      const raw: unknown = Object.hasOwn(value, name) ? Reflect.get(value, name) : undefined;
      if (raw === undefined) {
        if (!field.optional) return undefined;
        continue;
      }
      const read = field.read(raw);
      if (read === undefined) return undefined;
      out[name] = read;
    }
    return holds(out as never) ? out : undefined;
  };
}

const listOf =
  (read: Read, min: number, max: number, holds: (list: never[]) => boolean = () => true): Read =>
  (value) => {
    if (!Array.isArray(value) || value.length < min || value.length > max) return undefined;
    const items: unknown[] = [];
    for (const item of value as unknown[]) {
      const found = read(item);
      if (found === undefined) return undefined;
      items.push(found);
    }
    return holds(items as never[]) ? items : undefined;
  };

const RGBA = /^rgba\((\d{1,3}), ?(\d{1,3}), ?(\d{1,3}), ?(0|1|0?\.\d{1,3})\)$/;

const MAX_CHANNEL = 255;

const hexColor: Read = (value) =>
  typeof value === 'string' && HEX_COLOR.test(value) ? value.toUpperCase() : undefined;

const rgbaColor: Read = (value) => {
  const channels =
    typeof value === 'string' ? RGBA.exec(value)?.slice(1, 5).map(Number) : undefined;
  if (channels === undefined) return undefined;
  const [red = 0, green = 0, blue = 0, alpha = 0] = channels;
  const fits = [red, green, blue].every((channel) => channel <= MAX_CHANNEL) && alpha <= 1;
  return fits ? `rgba(${channels.join(', ')})` : undefined;
};

const styleColor = firstOf(hexColor, rgbaColor);

interface Placed {
  position: number;
}

const stops = listOf(
  shape({ color: required(styleColor), position: required(whole('position')) }),
  STYLE_RANGES.stops.min,
  STYLE_RANGES.stops.max,
  (list: Placed[]) =>
    list.every((entry, index) => entry.position >= (list[index - 1]?.position ?? 0)),
);

const angle = required(whole('angle'));
const place = { x: required(whole('position')), y: required(whole('position')) };

const fill = firstOf(
  shape({ type: required(oneOf(['solid'])), color: required(styleColor) }),
  shape({ type: required(oneOf(['linear'])), angle, stops: required(stops) }),
  shape({
    type: required(oneOf(['radial'])),
    shape: required(oneOf(STYLE_RADIAL_SHAPES)),
    ...place,
    stops: required(stops),
  }),
  shape({ type: required(oneOf(['conic'])), angle, ...place, stops: required(stops) }),
);

const glass = shape({
  blur: required(whole('glassBlur')),
  saturation: required(whole('glassSaturation')),
  tint: required(hexColor),
  opacity: required(whole('glassOpacity')),
  highlight: required(flag),
});

interface Shadow {
  x: number;
  y: number;
  blur: number;
  spread: number;
  inset: boolean;
}

const shadowFields = {
  x: required(whole('shadowOffset')),
  y: required(whole('shadowOffset')),
  blur: required(whole('shadowBlur')),
  spread: required(whole('shadowSpread')),
  color: required(styleColor),
  inset: required(flag),
};

const outerHolds = (value: Shadow) => value.inset || shadowReach(value) <= STYLE_SHADOW_REACH.outer;

const imageShadow = shape(shadowFields, outerHolds);

const textShadow = shape(
  shadowFields,
  (value: Shadow) =>
    outerHolds(value) && (!value.inset || shadowReach(value) <= STYLE_SHADOW_REACH.inset),
);

const border = shape({
  width: required(whole('borderWidth')),
  style: required(oneOf(STYLE_BORDER_STYLES)),
  color: required(styleColor),
});

const corners = (reach: RangeName, pill: boolean) => {
  const corner = pill ? firstOf(whole(reach), oneOf(['pill'])) : whole(reach);
  return shape({
    topLeft: optional(corner),
    topRight: optional(corner),
    bottomRight: optional(corner),
    bottomLeft: optional(corner),
  });
};

const roundedRadius = corners('radius', false);
const pillRadius = corners('radius', true);
const titleRadius = corners('titleRadius', false);

const visualFilter = shape({
  blur: optional(whole('blur')),
  brightness: optional(whole('brightness')),
  contrast: optional(whole('contrast')),
  saturate: optional(whole('saturate')),
  grayscale: optional(whole('grayscale')),
});

const contentTransform = shape({
  scale: optional(whole('contentScale')),
  translateX: optional(whole('contentTranslate')),
  translateY: optional(whole('contentTranslate')),
});

const FULL_SCALE = 100;

const imageTransform = shape(
  { rotate: optional(whole('rotate')), scale: optional(whole('scale')) },
  ({ rotate, scale }: { rotate?: number; scale?: number }) =>
    rotate === undefined || (scale ?? FULL_SCALE) <= FULL_SCALE,
);

const animation = (allowed: readonly AnimationPreset[] = STYLE_ANIMATION_IDS) =>
  shape(
    {
      preset: required(oneOf(allowed)),
      duration: required((value) => (Number.isSafeInteger(value) ? value : undefined)),
    },
    ({ preset, duration }: { preset: AnimationPreset; duration: number }) => {
      const range = isContinuous(preset)
        ? STYLE_RANGES.continuousDuration
        : STYLE_RANGES.onceDuration;
      return duration >= range.min && duration <= range.max;
    },
  );

const paintOf = (shadow: Read, radius: Read) => ({
  background: optional(listOf(fill, STYLE_RANGES.layers.min, STYLE_RANGES.layers.max)),
  glass: optional(glass),
  shadows: optional(listOf(shadow, 0, STYLE_RANGES.shadows.max)),
  border: optional(border),
  radius: optional(radius),
});

const fits = (value: object) => jsonBytes(value) <= LIMITS.styleElementBytes;

const elementStyle = shape(
  {
    ...paintOf(imageShadow, pillRadius),
    opacity: optional(whole('opacity')),
    filter: optional(visualFilter),
    transform: optional(imageTransform),
    blend: optional(oneOf(STYLE_BLEND_MODES)),
    animation: optional(animation()),
  },
  fits,
);

const calm = animation(STYLE_ANIMATIONS.calm);

const steady = animation(STYLE_ANIMATIONS.steady);

const framePaint = (radius: Read) => paintOf(textShadow, radius);

const backgroundStyle = shape(
  {
    background: optional(listOf(fill, STYLE_RANGES.layers.min, STYLE_RANGES.layers.max)),
    glass: optional(glass),
    shadows: optional(listOf(textShadow, 0, STYLE_RANGES.shadows.max)),
    border: optional(border),
    opacity: optional(whole('opacity')),
    animation: optional(calm),
  },
  fits,
);

const contentStyle = (radius: Read) =>
  shape(
    {
      ...framePaint(radius),
      opacity: optional(whole('contentOpacity')),
      transform: optional(contentTransform),
      animation: optional(steady),
    },
    fits,
  );

const lineStyle = (radius: Read) =>
  shape(
    {
      ...framePaint(radius),
      opacity: optional(whole('contentOpacity')),
      transform: optional(contentTransform),
      animation: optional(steady),
    },
    (value: Parameters<typeof gapSpent>[0]) => fits(value) && gapSpent(value) <= STYLE_LINE_GAP,
  );

const frameStyle = shape(
  {
    ...framePaint(roundedRadius),
    opacity: optional(whole('contentOpacity')),
    animation: optional(calm),
  },
  fits,
);

const sectionStyle = shape(
  {
    section: optional(frameStyle),
    background: optional(backgroundStyle),
    card: optional(contentStyle(roundedRadius)),
    button: optional(lineStyle(pillRadius)),
    title: optional(lineStyle(titleRadius)),
    image: optional(elementStyle),
  },
  (style: Parameters<typeof continuousCount>[0] & Parameters<typeof fadesTooMuch>[0]) =>
    continuousCount(style) <= STYLE_MAX_CONTINUOUS && !fadesTooMuch(style),
);

export function readSectionStyle(value: unknown): SectionStyle | undefined {
  const style = sectionStyle(value);
  return style === undefined ? undefined : (style as SectionStyle);
}
