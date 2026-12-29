import { HEX_COLOR, ID_PATTERN, isRecord } from '@marea/schema';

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
  if (!sections.every((section) => isRecord(section) && isId(section.id))) {
    throw new Error(INVALID);
  }
  if (!isRecord(customStyles)) throw new Error(INVALID);
  return {
    ...page,
    customStyles: {
      ...customStyles,
      buttons: keptLooks(customStyles.buttons),
      cards: keptLooks(customStyles.cards),
    },
  };
}
