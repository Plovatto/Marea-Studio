import { z } from 'zod';
import { ANIMATION_PARTS, animationOf, type AnimatedType } from './animation.ts';
import { button } from './button.ts';
import {
  ALIGNS,
  BACKGROUND_PATTERNS,
  CURRENCIES,
  DIVIDERS,
  GRADIENT_ANGLES,
  IMAGE_EFFECTS,
  IMAGE_OVERLAYS,
  MARE_COLORS,
  MARE_POINTERS,
  MARE_PRESETS,
  MARE_RANGES,
  MARE_STYLES,
  PADDINGS,
  PERIODS,
  SHOW_ON,
} from './enums.ts';
import { color, id, imageKey, line, paragraph, uniqueIds } from './fields.ts';
import { LIMITS } from './limits.ts';

const coordinate = z.int().min(-LIMITS.offset).max(LIMITS.offset);
const offset = z.strictObject({ x: coordinate, y: coordinate });

function perPart<const Parts extends readonly string[], Value extends z.ZodType>(
  parts: Parts,
  value: Value,
) {
  const shape = Object.fromEntries(parts.map((part) => [part, value.optional()]));
  return z.strictObject(shape as Record<Parts[number], z.ZodOptional<Value>>);
}

const mareRange = (key: keyof typeof MARE_RANGES) =>
  z.number().min(MARE_RANGES[key].min).max(MARE_RANGES[key].max);

const mare = z.strictObject({
  type: z.literal('mare'),
  preset: z.enum(MARE_PRESETS),
  style: z.enum(MARE_STYLES),
  colors: z.array(color).min(MARE_COLORS.min).max(MARE_COLORS.max),
  background: color,
  speed: mareRange('speed'),
  scale: mareRange('scale'),
  amplitude: mareRange('amplitude'),
  warp: mareRange('warp'),
  sheen: mareRange('sheen'),
  grain: mareRange('grain'),
  tilt: mareRange('tilt'),
  seed: mareRange('seed'),
  pointer: z.enum(MARE_POINTERS),
  splash: z.boolean(),
  parallax: z.boolean(),
  overlay: z.literal(IMAGE_OVERLAYS),
});

const background = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('tema') }),
  z.strictObject({ type: z.literal('cor'), color }),
  z.strictObject({
    type: z.literal('degrade'),
    from: color,
    to: color,
    angle: z.literal(GRADIENT_ANGLES),
  }),
  z.strictObject({
    type: z.literal('imagem'),
    imageKey,
    effect: z.enum(IMAGE_EFFECTS),
    overlay: z.literal(IMAGE_OVERLAYS),
  }),
  z.strictObject({ type: z.literal('efeito'), pattern: z.enum(BACKGROUND_PATTERNS) }),
  mare,
]);

const notYet = z.strictObject({});

const title = line(0, LIMITS.title).optional();
const subtitle = paragraph(0, LIMITS.text).optional();
const buttonText = line(0, LIMITS.buttonText).optional();
const heading = { title, subtitle };

const itemList = <T extends z.ZodType<{ id: string }>>(item: T, max: number) =>
  z
    .array(item)
    .min(1)
    .max(max)
    .refine(uniqueIds, 'repeats an id')
    .meta({ minItems: 1, maxItems: max });

const noItems = z.array(z.never()).max(0);

const titledItem = z.strictObject({
  id,
  title: line(1, LIMITS.title),
  text: paragraph(0, LIMITS.text),
});

const price = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('amount'),
    amount_minor: z.int().min(0).max(LIMITS.priceMinor),
    currency: z.enum(CURRENCIES),
  }),
  z.strictObject({ type: z.literal('on_request') }),
]);

const plan = z.strictObject({
  id,
  name: line(1, LIMITS.planName),
  price,
  period: z.enum(PERIODS),
  features: z
    .array(line(1, LIMITS.planFeature))
    .max(LIMITS.planFeatures)
    .meta({ maxItems: LIMITS.planFeatures }),
  highlighted: z.boolean(),
  button,
});

const plans = itemList(plan, LIMITS.plans)
  .refine((list) => list.filter((entry) => entry.highlighted).length <= 1, 'highlights two plans')
  .refine(
    (list) =>
      new Set(list.flatMap((entry) => (entry.price.type === 'amount' ? entry.price.currency : [])))
        .size <= 1,
    'mixes currencies',
  )
  .meta({ minItems: 1, maxItems: LIMITS.plans });

const question = z.strictObject({
  id,
  question: line(1, LIMITS.question),
  answer: paragraph(1, LIMITS.answer),
});

function section<
  Type extends AnimatedType,
  const Variants extends readonly [string, ...string[]],
  Content extends z.ZodRawShape,
  Items extends z.ZodType,
  const Parts extends readonly string[],
>(type: Type, variants: Variants, content: Content, items: Items, parts: Parts) {
  return z.strictObject({
    id,
    type: z.literal(type),
    name: line(1, LIMITS.sectionName),
    hidden: z.boolean(),
    showOn: z.enum(SHOW_ON),
    variant: z.enum(variants),
    padding: z.enum(PADDINGS),
    align: z.enum(ALIGNS),
    divider: z.enum(DIVIDERS),
    content: z.strictObject(content),
    items,
    hide: perPart(parts, z.boolean()),
    offsets: perPart(parts, offset),
    partStyles: notYet,
    background,
    animation: animationOf(ANIMATION_PARTS[type]),
    free: noItems,
  });
}

const LIST_PARTS = ['titulo', 'texto', 'itens'] as const;

export const sectionSchema = z.discriminatedUnion('type', [
  section(
    'hero',
    ['centro', 'esquerda', 'split'],
    { ...heading, eyebrow: title, cta: buttonText, cta2: buttonText },
    noItems,
    ['titulo', 'texto', 'selo', 'botoes', 'btn2', 'midia'],
  ),
  section(
    'benefits',
    ['cards', 'lista', 'limpo'],
    heading,
    itemList(titledItem, LIMITS.benefits),
    LIST_PARTS,
  ),
  section(
    'how_it_works',
    ['linha', 'lista'],
    heading,
    itemList(titledItem, LIMITS.steps),
    LIST_PARTS,
  ),
  section('pricing', ['cards', 'lista'], heading, plans, [...LIST_PARTS, 'botoes']),
  section('faq', ['padrao'], heading, itemList(question, LIMITS.questions), LIST_PARTS),
  section('cta', ['padrao'], { ...heading, placeholder: title, button: buttonText }, noItems, [
    'titulo',
    'texto',
    'botoes',
  ]),
]);
