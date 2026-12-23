import {
  ANIMATION_PARTS,
  BACKGROUND_PATTERNS,
  BUTTON_STYLES,
  CARD_STYLES,
  CURRENCIES,
  CUSTOM_ANIMATIONS,
  FONT_CATEGORIES,
  FONT_GROUPS,
  GRADIENT_ANGLES,
  HEADING_WEIGHTS,
  LIMITS,
  MARE_COLORS,
  MARE_POINTERS,
  MARE_PRESETS,
  MARE_RANGES,
  MARE_STYLES,
  PERIODS,
  RADII,
  sectionForm,
  sectionSchema,
  SIZES,
  TITLE_CASES,
  TITLE_SIZES,
  type FormField,
} from '@marea/schema';
import { ITEM_FIELDS } from '../tools/item-tools.ts';
import { TEXT_FIELDS } from '../tools/section-tools.ts';
import type { SectionType } from '../tools/types.ts';

const SECTION_USES: Record<SectionType, string> = {
  hero: 'opening of the page, with the main promise and the main button',
  benefits: 'reasons to choose the business',
  how_it_works: 'steps from first contact to result, in order',
  pricing: 'plans and prices',
  faq: 'questions customers ask before buying',
  testimonials: 'words of real customers',
  map: 'title above an address, hours and phone card that the owner fills in the Address and hours app',
  cta: 'final call to action, with a field and a button',
  tilt_cards: 'cards that tilt, for services or products',
  card_stack: 'pile of quotes to flip through',
  card_fan: 'fan of a few highlight cards',
  carousel: 'cards that slide sideways',
  scratch_card: 'card to scratch that reveals a prize',
  prize_wheel: 'wheel of prizes to spin',
  gravity_tags: 'short words that fall and pile up',
  before_after: 'two images compared with a slider',
  countdown: 'time left until a date',
};

const BUTTON_LOOKS: Record<(typeof BUTTON_STYLES)[number], string> = {
  solido: 'solid',
  contorno: 'outline',
  pilula: 'pill',
  vidro: 'glass',
  suave: 'soft tint',
  degrade: 'gradient',
  sombra: 'colored shadow',
  tresd: '3D',
  brutal: 'hard edges',
  neon: 'neon glow',
  contraste: 'high contrast',
  sublinhado: 'underlined text',
};

const CARD_LOOKS: Record<(typeof CARD_STYLES)[number], string> = {
  borda: 'thin border',
  sombra: 'soft shadow',
  vidro: 'glass',
  preenchido: 'filled',
  limpo: 'no box',
  neon: 'neon glow',
  brutal: 'hard edges',
  degrade: 'gradient',
  papel: 'paper',
  elevado: 'raised',
};

const list = (values: readonly (string | number)[]) => values.join(', ');

const glossed = (looks: Readonly<Record<string, string>>) =>
  list(Object.entries(looks).map(([value, meaning]) => `${value} (${meaning})`));

const fieldText = (name: string, { min, max, maxLines }: FormField) => {
  const size = `${name} ${min > 0 ? 'required, ' : ''}max ${String(max)}`;
  return maxLines === undefined
    ? size
    : `${name} up to ${String(maxLines)} lines of ${String(max)}`;
};

const TEXT_FIELD_NAMES: ReadonlySet<string> = new Set(TEXT_FIELDS);

const itemFieldName = (path: readonly string[]) =>
  path.join('.') === 'button.text' ? 'buttonText' : path.join('.');

const fieldTexts = (
  fields: readonly FormField[],
  known: ReadonlySet<string>,
  nameOf: (path: readonly string[]) => string,
) =>
  fields.flatMap((field) => {
    const name = nameOf(field.path);
    return known.has(name) ? [fieldText(name, field)] : [];
  });

function sectionLine(type: SectionType, variants: readonly string[]) {
  const form = sectionForm(type);
  const texts = fieldTexts(form.content, TEXT_FIELD_NAMES, (path) => path.join('.'));
  const fields = fieldTexts(form.item, ITEM_FIELDS, itemFieldName);
  const items =
    form.maxItems === 0
      ? 'no items'
      : `${String(form.minItems)} to ${String(form.maxItems)} items (${fields.join('; ')})`;
  return `${type}: ${SECTION_USES[type]}. Texts: ${texts.join('; ')}. List: ${items}. Animated parts: ${list(ANIMATION_PARTS[type])}. Variants: ${list(variants)}.`;
}

export const SECTION_LINES = sectionSchema.options.map(({ shape }) =>
  sectionLine(shape.type.value, shape.variant.options),
);

export const PRICE_LINE = `Prices of plans: {"type":"amount","amount_minor":4990,"currency":"BRL"} means 49.90 (always a whole number of cents), or {"type":"on_request"}. Currencies: ${list(CURRENCIES)}, one per section. Periods: ${list(PERIODS)}. At most one highlighted plan.`;

export const COLOR_LINE =
  'Every color is # and six hexadecimal digits, for example #0F766E: no names, no short form, no transparency.';

const FONTS_BY_KIND = FONT_CATEGORIES.map(
  (category) => `${category}: ${list(FONT_GROUPS[category])}`,
).join('. ');

export const THEME_LINES = [
  COLOR_LINE,
  `Fonts, exact names only. ${FONTS_BY_KIND}.`,
  `button: ${glossed(BUTTON_LOOKS)}.`,
  `card: ${glossed(CARD_LOOKS)}.`,
  `titleSize: ${list(TITLE_SIZES)} (small to very large). titleCase: ${list(TITLE_CASES)}. headingWeight: ${list(HEADING_WEIGHTS)}. radius: ${list(RADII)}. buttonSize: ${list(SIZES)}. energy: 0 (still) to ${String(LIMITS.energy)} (very lively).`,
];

const RANGES = Object.entries(MARE_RANGES)
  .map(([name, { min, max }]) => `${name} ${String(min)} to ${String(max)}`)
  .join(', ');

export const OWN_BACKGROUND_LINES = [
  '{"type":"cor","color"}: one flat color.',
  `{"type":"degrade","from","to","angle"}: gradient, angle one of ${list(GRADIENT_ANGLES)}.`,
  `{"type":"efeito","pattern"}: pattern, one of ${list(BACKGROUND_PATTERNS)}.`,
  `{"type":"mare",...}: animated, every field required. preset: ${list(MARE_PRESETS)}. style: ${list(MARE_STYLES)}. colors: ${String(MARE_COLORS.min)} to ${String(MARE_COLORS.max)}. pointer: ${list(MARE_POINTERS)}. Ranges: ${RANGES}.`,
];

export const BACKGROUND_LINES = [
  '{"type":"tema"}: the page color.',
  ...OWN_BACKGROUND_LINES,
  '{"type":"imagem",...}: only with an imageKey that is already in the page.',
  `At most ${String(LIMITS.mareSections)} sections of a page use "mare".`,
];

export const OWN_LOOK_LINES = [
  `name: max ${String(LIMITS.customStyleName)} characters. Every other field is optional.`,
  `fill or gradient {from,to,angle}, never both; angle one of ${list(GRADIENT_ANGLES)}.`,
  `text: color of the letters. border {width 1 to ${String(LIMITS.customBorder)}, color}. radius 0 to ${String(LIMITS.customRadius)} (${String(LIMITS.customRadius)} is a full pill).`,
  `shadow {y 0 to ${String(LIMITS.customShadowY)}, blur 0 to ${String(LIMITS.customShadowBlur)}, color, opacity ${String(LIMITS.customShadowOpacityMin)} to 100}. glow {size ${String(LIMITS.customGlowMin)} to ${String(LIMITS.customGlow)}, color}.`,
  `animation: ${list(CUSTOM_ANIMATIONS)}; leave it out unless the owner asks for movement.`,
];
