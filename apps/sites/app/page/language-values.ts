import {
  BACKGROUND_PATTERNS,
  EASINGS,
  ENTRANCES,
  FREE_OPACITIES,
  GRADIENT_ANGLES,
  HEX_COLOR,
  ID_PATTERN,
  IMAGE_EFFECTS,
  IMAGE_OVERLAYS,
  isImageKey,
  isRecord,
  LIMITS,
  LOOPS,
  MARE_COLORS,
  MARE_POINTERS,
  MARE_PRESETS,
  MARE_RANGES,
  MARE_STYLES,
} from '@marea/schema';

export const INVALID = 'invalid published page';

const THEME_COLORS = ['pageBg', 'accent', 'accent2'] as const;

const isHex = (value: unknown) => typeof value === 'string' && HEX_COLOR.test(value);

const isId = (value: unknown) => typeof value === 'string' && ID_PATTERN.test(value);

const isNumber = (value: unknown) => typeof value === 'number' && Number.isFinite(value);

const isOptionalId = (value: unknown) => value === undefined || isId(value);

const isOptionalHex = (value: unknown) => value === undefined || isHex(value);

function partHolds(part: unknown, colors: readonly string[], numbers: readonly string[]) {
  if (part === undefined) return true;
  return (
    isRecord(part) &&
    colors.every((key) => isHex(part[key])) &&
    numbers.every((key) => isNumber(part[key]))
  );
}

function gradientHolds(gradient: unknown) {
  if (gradient === undefined) return true;
  if (!isRecord(gradient)) return false;
  return (
    isHex(gradient.from) &&
    isHex(gradient.to) &&
    (gradient.angle === 'radial' || isNumber(gradient.angle))
  );
}

const isOneOf = (list: readonly unknown[], value: unknown) => list.includes(value);

const inRange = (value: unknown, range: { min: number; max: number }) =>
  typeof value === 'number' && value >= range.min && value <= range.max;

const MARE_KEYS = Object.keys(MARE_RANGES) as (keyof typeof MARE_RANGES)[];

function mareHolds(background: Record<string, unknown>) {
  const { colors } = background;
  return (
    isOneOf(MARE_PRESETS, background.preset) &&
    isOneOf(MARE_STYLES, background.style) &&
    isOneOf(MARE_POINTERS, background.pointer) &&
    isOneOf(IMAGE_OVERLAYS, background.overlay) &&
    isHex(background.background) &&
    Array.isArray(colors) &&
    inRange(colors.length, MARE_COLORS) &&
    colors.every(isHex) &&
    MARE_KEYS.every((key) => inRange(background[key], MARE_RANGES[key]))
  );
}

function backgroundHolds(background: unknown) {
  if (background === undefined) return true;
  if (!isRecord(background)) return false;
  switch (background.type) {
    case 'tema':
      return true;
    case 'cor':
      return isHex(background.color);
    case 'degrade':
      return (
        isHex(background.from) && isHex(background.to) && isOneOf(GRADIENT_ANGLES, background.angle)
      );
    case 'imagem':
      return (
        typeof background.imageKey === 'string' &&
        isImageKey(background.imageKey) &&
        isOneOf(IMAGE_EFFECTS, background.effect) &&
        isOneOf(IMAGE_OVERLAYS, background.overlay)
      );
    case 'efeito':
      return isOneOf(BACKGROUND_PATTERNS, background.pattern);
    case 'mare':
      return mareHolds(background);
    default:
      return false;
  }
}

const FREE_BOUNDS = {
  x: { min: 0, max: LIMITS.freeX },
  z: { min: 0, max: LIMITS.freeLayer },
  y: { min: 0, max: LIMITS.freeY },
  w: { min: LIMITS.freeWidthMin, max: LIMITS.freeWidth },
  rot: { min: -LIMITS.freeRotation, max: LIMITS.freeRotation },
} as const;

const FREE_KEYS = Object.keys(FREE_BOUNDS) as (keyof typeof FREE_BOUNDS)[];

const inWholeRange = (value: unknown, range: { min: number; max: number }) =>
  Number.isInteger(value) && inRange(value, range);

function motionHolds(animation: unknown) {
  if (animation === undefined) return true;
  return (
    isRecord(animation) &&
    isOneOf(ENTRANCES, animation.entrance) &&
    isOneOf(EASINGS, animation.easing) &&
    isOneOf(LOOPS, animation.loop) &&
    inWholeRange(animation.duration, { min: 0, max: LIMITS.animationDuration }) &&
    inWholeRange(animation.delay, { min: 0, max: LIMITS.animationDelay }) &&
    (animation.stagger === undefined ||
      inWholeRange(animation.stagger, { min: 0, max: LIMITS.animationStagger }))
  );
}

const sectionMotionHolds = (animation: unknown) =>
  isRecord(animation) && Object.values(animation).every(motionHolds);

const freeHolds = (element: unknown) =>
  isRecord(element) &&
  isOptionalHex(element.color) &&
  isOneOf(FREE_OPACITIES, element.opacity) &&
  FREE_KEYS.every((key) => inWholeRange(element[key], FREE_BOUNDS[key])) &&
  motionHolds(element.animation);

const sectionHolds = (section: unknown) =>
  isRecord(section) &&
  isId(section.id) &&
  backgroundHolds(section.background) &&
  sectionMotionHolds(section.animation) &&
  Array.isArray(section.free) &&
  section.free.every(freeHolds);

const PRESET_TYPES = ['cor', 'degrade', 'efeito', 'mare'];

const presetHolds = (preset: unknown) =>
  isRecord(preset) &&
  isId(preset.id) &&
  isRecord(preset.background) &&
  isOneOf(PRESET_TYPES, preset.background.type) &&
  backgroundHolds(preset.background);

function keptPresets(list: unknown): unknown[] | undefined {
  if (list === undefined) return undefined;
  if (!Array.isArray(list)) throw new Error(INVALID);
  const presets: unknown[] = list;
  return presets.filter(presetHolds);
}

function lookHolds(look: unknown) {
  if (!isRecord(look)) return false;
  return (
    isId(look.id) &&
    isOptionalHex(look.fill) &&
    isOptionalHex(look.text) &&
    (look.radius === undefined || isNumber(look.radius)) &&
    gradientHolds(look.gradient) &&
    partHolds(look.border, ['color'], ['width']) &&
    partHolds(look.shadow, ['color'], ['y', 'blur', 'opacity']) &&
    partHolds(look.glow, ['color'], ['size'])
  );
}

function keptLooks(list: unknown): unknown[] {
  if (!Array.isArray(list)) throw new Error(INVALID);
  const looks: unknown[] = list;
  return looks.filter(lookHolds);
}

export function checkedLanguagePage<Page extends object>(page: Page): Page {
  const { theme, sections, customStyles } = page as Record<string, unknown>;
  if (!isRecord(theme) || !THEME_COLORS.every((key) => isHex(theme[key]))) {
    throw new Error(INVALID);
  }
  if (!isOptionalId(theme.customButton) || !isOptionalId(theme.customCard)) {
    throw new Error(INVALID);
  }
  if (!Array.isArray(sections)) throw new Error(INVALID);
  if (!sections.every(sectionHolds)) throw new Error(INVALID);
  if (!isRecord(customStyles)) throw new Error(INVALID);
  const backgrounds = keptPresets(customStyles.backgrounds);
  return {
    ...page,
    customStyles: {
      ...customStyles,
      buttons: keptLooks(customStyles.buttons),
      cards: keptLooks(customStyles.cards),
      ...(backgrounds === undefined ? {} : { backgrounds }),
    },
  };
}
