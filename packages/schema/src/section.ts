import { z } from 'zod';
import { ANIMATION_PARTS, animationOf, ITEM_MOTION, type AnimatedType } from './animation.ts';
import { button } from './button.ts';
import {
  ALIGNS,
  BACKGROUND_PATTERNS,
  CONTACT_FIELD_TYPES,
  COUNTDOWN_ENDS,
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
import { decorations } from './decoration.ts';
import { color, id, imageKey, line, minuteInstant, paragraph, uniqueIds } from './fields.ts';
import { freeElements } from './free.ts';
import { LIMITS } from './limits.ts';
import { offsetMap, unknownOffsetKey } from './offsets.ts';
import { sectionStyle } from './style.ts';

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

const flat = z.strictObject({ type: z.literal('cor'), color });
const blend = z.strictObject({
  type: z.literal('degrade'),
  from: color,
  to: color,
  angle: z.literal(GRADIENT_ANGLES),
});
const pattern = z.strictObject({ type: z.literal('efeito'), pattern: z.enum(BACKGROUND_PATTERNS) });

export const presetBackground = z.discriminatedUnion('type', [flat, blend, pattern, mare]);

export const background = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('tema') }),
  flat,
  blend,
  z.strictObject({
    type: z.literal('imagem'),
    imageKey,
    effect: z.enum(IMAGE_EFFECTS),
    overlay: z.literal(IMAGE_OVERLAYS),
  }),
  pattern,
  mare,
]);

const notYet = z.strictObject({});

const title = line(0, LIMITS.title).optional();
const subtitle = paragraph(0, LIMITS.text).optional();
const buttonText = line(0, LIMITS.buttonText).optional();
const heading = { title, subtitle };

const itemList = <T extends z.ZodType<{ id: string }>>(item: T, max: number, min = 1) =>
  z
    .array(item)
    .min(min)
    .max(max)
    .refine(uniqueIds, 'repeats an id')
    .meta({ minItems: min, maxItems: max });

const noItems = z.array(z.never()).max(0);

const titledItem = z.strictObject({
  id,
  title: line(1, LIMITS.title),
  text: paragraph(0, LIMITS.text),
});

const quoteItem = z.strictObject({
  id,
  text: paragraph(1, LIMITS.text),
  author: line(0, LIMITS.signature),
});

const testimonial = quoteItem.extend({
  author: line(1, LIMITS.signature),
  role: line(0, LIMITS.signature).optional(),
  photo: imageKey.optional(),
});

const wheelPrize = z.strictObject({ id, prize: line(1, LIMITS.wheelPrize) });

const tag = z.strictObject({ id, text: line(1, LIMITS.tag) });

const compareLabel = line(1, LIMITS.compareLabel);

const compareImage = z.strictObject({ key: imageKey, alt: line(1, LIMITS.imageAlt) });

export const price = z.discriminatedUnion('type', [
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

const contactField = z.strictObject({
  id,
  label: line(1, LIMITS.contactLabel),
  type: z.enum(CONTACT_FIELD_TYPES),
  required: z.boolean(),
});

const contactFields = itemList(contactField, LIMITS.contactFields)
  .refine(
    (list) => list.filter((entry) => entry.type === 'email').length <= 1,
    'repeats the e-mail field',
  )
  .refine((list) => list.some((entry) => entry.required), 'has no required field')
  .meta({ minItems: 1, maxItems: LIMITS.contactFields });

const question = z.strictObject({
  id,
  question: line(1, LIMITS.question),
  answer: paragraph(1, LIMITS.answer),
});

export const itemSchemas = { titledItem, quoteItem, wheelPrize, tag, plan, question };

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
    offsets: offsetMap,
    partStyles: notYet,
    style: sectionStyle.optional(),
    decorations: decorations.optional(),
    background,
    animation: animationOf(ANIMATION_PARTS[type], ITEM_MOTION[type]),
    free: freeElements,
  });
}

const LIST_PARTS = ['titulo', 'texto', 'itens'] as const;

const sections = z.discriminatedUnion('type', [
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
  section(
    'testimonials',
    ['cards', 'lista'],
    heading,
    itemList(testimonial, LIMITS.testimonials),
    LIST_PARTS,
  ),
  section('map', ['padrao'], heading, noItems, LIST_PARTS),
  section(
    'contact',
    ['padrao'],
    { ...heading, button: line(1, LIMITS.buttonText) },
    contactFields,
    LIST_PARTS,
  ),
  section(
    'newsletter',
    ['padrao'],
    {
      ...heading,
      button: line(1, LIMITS.buttonText),
      consent: line(1, LIMITS.newsletterConsent),
    },
    noItems,
    LIST_PARTS,
  ),
  section(
    'booking',
    ['padrao'],
    { ...heading, button: line(1, LIMITS.buttonText) },
    noItems,
    LIST_PARTS,
  ),
  section('cta', ['padrao'], { ...heading, placeholder: title, button: buttonText }, noItems, [
    'titulo',
    'texto',
    'botoes',
  ]),
  section('tilt_cards', ['padrao'], heading, itemList(titledItem, LIMITS.tiltCards), LIST_PARTS),
  section('card_stack', ['padrao'], heading, itemList(quoteItem, LIMITS.stackCards), LIST_PARTS),
  section('card_fan', ['padrao'], heading, itemList(titledItem, LIMITS.fanCards), LIST_PARTS),
  section('carousel', ['padrao'], heading, itemList(titledItem, LIMITS.carouselCards), LIST_PARTS),
  section(
    'scratch_card',
    ['padrao'],
    { ...heading, reveal: line(1, LIMITS.scratchPrize) },
    noItems,
    LIST_PARTS,
  ),
  section(
    'prize_wheel',
    ['padrao'],
    heading,
    itemList(wheelPrize, LIMITS.wheelPrizes, LIMITS.wheelPrizesMin),
    LIST_PARTS,
  ),
  section('gravity_tags', ['padrao'], heading, itemList(tag, LIMITS.tags), LIST_PARTS),
  section(
    'before_after',
    ['padrao'],
    {
      ...heading,
      before: compareLabel,
      after: compareLabel,
      beforeImage: compareImage.optional(),
      afterImage: compareImage.optional(),
      position: z.int().min(0).max(LIMITS.comparePosition),
    },
    noItems,
    LIST_PARTS,
  ),
  section(
    'countdown',
    ['padrao'],
    {
      ...heading,
      target: minuteInstant(LIMITS.countdownFrom, LIMITS.countdownUntil),
      ended: z.enum(COUNTDOWN_ENDS),
      endText: line(1, LIMITS.countdownEnd),
    },
    noItems,
    LIST_PARTS,
  ),
]);

export const SECTION_PARTS: Readonly<Record<string, readonly string[]>> = Object.fromEntries(
  sections.options.map((option) => [option.shape.type.value, Object.keys(option.shape.hide.shape)]),
);

export const sectionSchema = sections.superRefine((value, context) => {
  const unknown = unknownOffsetKey(value, SECTION_PARTS[value.type] ?? []);
  if (unknown === undefined) return;
  context.addIssue({
    code: 'custom',
    path: ['offsets', unknown],
    message: 'positions something that is not in the section',
  });
});
