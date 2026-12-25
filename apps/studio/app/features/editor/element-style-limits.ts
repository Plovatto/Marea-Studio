import {
  isContinuous,
  shadowReach,
  STYLE_ANIMATION_IDS,
  STYLE_ANIMATIONS,
  STYLE_LINE_GAP,
  STYLE_RANGES,
  STYLE_SHADOW_REACH,
  STYLE_TARGETS,
  type AnimationPreset,
  type ElementStyle,
  type SectionStyle,
  type StyleShadow,
  type StyleTarget,
} from '@marea/schema';

export interface Bounds {
  min: number;
  max: number;
}

type RadiusKind = 'none' | 'rounded' | 'pill' | 'title';

type TransformKind = 'none' | 'content' | 'image';

interface Features {
  radius: RadiusKind;
  opacity: 'opacity' | 'contentOpacity';
  image: boolean;
  transform: TransformKind;
  line: boolean;
  animations: readonly AnimationPreset[];
}

export const FEATURES: Readonly<Record<StyleTarget, Features>> = {
  section: {
    radius: 'rounded',
    opacity: 'contentOpacity',
    image: false,
    transform: 'none',
    line: false,
    animations: STYLE_ANIMATIONS.calm,
  },
  background: {
    radius: 'none',
    opacity: 'opacity',
    image: false,
    transform: 'none',
    line: false,
    animations: STYLE_ANIMATIONS.calm,
  },
  card: {
    radius: 'rounded',
    opacity: 'contentOpacity',
    image: false,
    transform: 'content',
    line: false,
    animations: STYLE_ANIMATIONS.steady,
  },
  button: {
    radius: 'pill',
    opacity: 'contentOpacity',
    image: false,
    transform: 'content',
    line: true,
    animations: STYLE_ANIMATIONS.steady,
  },
  title: {
    radius: 'title',
    opacity: 'contentOpacity',
    image: false,
    transform: 'content',
    line: true,
    animations: STYLE_ANIMATIONS.steady,
  },
  image: {
    radius: 'pill',
    opacity: 'opacity',
    image: true,
    transform: 'image',
    line: false,
    animations: STYLE_ANIMATION_IDS,
  },
};

export const radiusBounds = (target: StyleTarget): Bounds | undefined => {
  const { radius } = FEATURES[target];
  if (radius === 'none') return undefined;
  return radius === 'title' ? STYLE_RANGES.titleRadius : STYLE_RANGES.radius;
};

const MIN_VISIBLE = STYLE_RANGES.contentOpacity.min * 100;

const FULL = 100;

const FADED: readonly StyleTarget[] = ['card', 'button', 'title'];

const raised = (range: Bounds, floor: number): Bounds => ({
  min: Math.min(range.max, Math.max(range.min, Math.ceil(floor))),
  max: range.max,
});

export function opacityBounds(style: SectionStyle | undefined, target: StyleTarget): Bounds {
  const range = STYLE_RANGES[FEATURES[target].opacity];
  if (FEATURES[target].opacity === 'opacity') return range;
  if (target === 'section') {
    const lowest = Math.min(...FADED.map((part) => style?.[part]?.opacity ?? FULL));
    return raised(range, MIN_VISIBLE / lowest);
  }
  return raised(range, MIN_VISIBLE / (style?.section?.opacity ?? FULL));
}

export const reachRoom = (target: StyleTarget, style: ElementStyle, inset: boolean) => {
  if (inset) return target === 'image' ? Number.POSITIVE_INFINITY : STYLE_SHADOW_REACH.inset;
  const moved = FEATURES[target].line ? Math.abs(style.transform?.translateY ?? 0) : 0;
  return Math.min(STYLE_SHADOW_REACH.outer, STYLE_LINE_GAP - moved);
};

const cap = (range: Bounds, room: number): Bounds => {
  const reach = Math.max(0, room);
  return { min: Math.max(range.min, -reach), max: Math.min(range.max, reach) };
};

const upTo = (range: Bounds, room: number): Bounds => ({
  min: range.min,
  max: Math.max(range.min, Math.min(range.max, room)),
});

type ShadowField = 'x' | 'y' | 'blur' | 'spread';

export function shadowBounds(shadow: StyleShadow, limit: number): Record<ShadowField, Bounds> {
  const offset = Math.max(Math.abs(shadow.x), Math.abs(shadow.y));
  const across = cap(STYLE_RANGES.shadowOffset, limit - shadow.spread - shadow.blur);
  return {
    x: across,
    y: across,
    blur: upTo(STYLE_RANGES.shadowBlur, limit - offset - shadow.spread),
    spread: upTo(STYLE_RANGES.shadowSpread, limit - offset - shadow.blur),
  };
}

const clamp = (value: number, range: Bounds) => Math.min(range.max, Math.max(range.min, value));

const FIT_ORDER: readonly ShadowField[] = ['blur', 'spread', 'x', 'y'];

export const fitShadow = (shadow: StyleShadow, limit: number): StyleShadow =>
  FIT_ORDER.reduce(
    (current, field) => ({
      ...current,
      [field]: clamp(current[field], shadowBounds(current, limit)[field]),
    }),
    shadow,
  );

const reachOfShadows = (shadows: readonly StyleShadow[] | undefined) =>
  Math.max(0, ...(shadows ?? []).filter((shadow) => !shadow.inset).map(shadowReach));

export function moveBounds(target: StyleTarget, style: ElementStyle): Bounds {
  const range = STYLE_RANGES.contentTranslate;
  if (!FEATURES[target].line) return range;
  return cap(range, STYLE_LINE_GAP - reachOfShadows(style.shadows));
}

const FULL_SCALE = 100;

export const rotationAllowed = (style: ElementStyle) =>
  (style.transform?.scale ?? FULL_SCALE) <= FULL_SCALE;

export const scaleBounds = (target: StyleTarget, style: ElementStyle): Bounds => {
  if (FEATURES[target].transform !== 'image') return STYLE_RANGES.contentScale;
  const range = STYLE_RANGES.scale;
  return style.transform?.rotate === undefined ? range : { min: range.min, max: FULL_SCALE };
};

export const durationBounds = (preset: AnimationPreset): Bounds =>
  isContinuous(preset) ? STYLE_RANGES.continuousDuration : STYLE_RANGES.onceDuration;

export function presetsFor(
  style: SectionStyle | undefined,
  target: StyleTarget,
): readonly AnimationPreset[] {
  const taken = STYLE_TARGETS.some((part) => {
    const preset = style?.[part]?.animation?.preset;
    return part !== target && preset !== undefined && isContinuous(preset);
  });
  return FEATURES[target].animations.filter((preset) => !(taken && isContinuous(preset)));
}

export const continuousTaken = (style: SectionStyle | undefined, target: StyleTarget) =>
  presetsFor(style, target).length < FEATURES[target].animations.length;
