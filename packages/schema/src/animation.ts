import { z } from 'zod';
import {
  BUTTON_HOVERS,
  EASINGS,
  ENTRANCES,
  FREE_HOVERS,
  ITEM_HOVERS,
  LOOPS,
  MEDIA_HOVERS,
  type ANIMATION_COMBOS,
} from './enums.ts';
import { LIMITS } from './limits.ts';

const timing = {
  entrance: z.enum(ENTRANCES),
  duration: z.int().min(0).max(LIMITS.animationDuration),
  delay: z.int().min(0).max(LIMITS.animationDelay),
  easing: z.enum(EASINGS),
  loop: z.enum(LOOPS),
};

export const PART_HOVERS = {
  itens: ITEM_HOVERS,
  botoes: BUTTON_HOVERS,
  midia: MEDIA_HOVERS,
} as const;

const stagger = z.int().min(0).max(LIMITS.animationStagger);

const ANY_HOVERS = [...new Set([...ITEM_HOVERS, ...BUTTON_HOVERS, ...MEDIA_HOVERS])];

export const animationValue = z.strictObject({
  ...timing,
  hover: z.enum(ANY_HOVERS).optional(),
  stagger: stagger.optional(),
});

const ITEM_SCHEMAS = {
  full: z.strictObject({ ...timing, hover: z.enum(ITEM_HOVERS), stagger }),
  sequence: z.strictObject({ ...timing, stagger }),
  whole: z.strictObject(timing),
};

type ItemMotion = keyof typeof ITEM_SCHEMAS;

const PART_SCHEMAS = {
  titulo: z.strictObject(timing),
  texto: z.strictObject(timing),
  itens: ITEM_SCHEMAS.full,
  botoes: z.strictObject({ ...timing, hover: z.enum(BUTTON_HOVERS) }),
  midia: z.strictObject({ ...timing, hover: z.enum(MEDIA_HOVERS) }),
};

export type AnimationPart = keyof typeof PART_SCHEMAS;
export type HoverPart = keyof typeof PART_HOVERS;
export type Hover = (typeof PART_HOVERS)[HoverPart][number];
export type AnimationCombo = (typeof ANIMATION_COMBOS)[number];
export type Animation = z.infer<typeof PART_SCHEMAS.titulo> & { hover?: Hover; stagger?: number };
export type SectionAnimation = Partial<Record<AnimationPart, Animation | undefined>>;

export const LIST_PARTS = ['titulo', 'texto', 'itens'] as const;

export const ANIMATION_PARTS = {
  hero: ['titulo', 'texto', 'botoes', 'midia'],
  benefits: LIST_PARTS,
  how_it_works: LIST_PARTS,
  pricing: LIST_PARTS,
  faq: LIST_PARTS,
  testimonials: LIST_PARTS,
  map: LIST_PARTS,
  contact: LIST_PARTS,
  newsletter: LIST_PARTS,
  booking: LIST_PARTS,
  cta: ['titulo', 'texto', 'botoes'],
  tilt_cards: LIST_PARTS,
  card_stack: LIST_PARTS,
  card_fan: LIST_PARTS,
  carousel: LIST_PARTS,
  scratch_card: LIST_PARTS,
  prize_wheel: LIST_PARTS,
  gravity_tags: LIST_PARTS,
  before_after: LIST_PARTS,
  countdown: LIST_PARTS,
} as const satisfies Record<string, readonly AnimationPart[]>;

export type AnimatedType = keyof typeof ANIMATION_PARTS;

export const ITEM_MOTION = {
  hero: 'full',
  benefits: 'full',
  how_it_works: 'full',
  pricing: 'full',
  faq: 'full',
  testimonials: 'full',
  map: 'whole',
  contact: 'whole',
  newsletter: 'whole',
  booking: 'whole',
  cta: 'full',
  tilt_cards: 'sequence',
  card_stack: 'whole',
  card_fan: 'whole',
  carousel: 'full',
  scratch_card: 'whole',
  prize_wheel: 'whole',
  gravity_tags: 'whole',
  before_after: 'whole',
  countdown: 'whole',
} as const satisfies Record<AnimatedType, ItemMotion>;

type PartSchema<Part extends AnimationPart, Motion extends ItemMotion> = Part extends 'itens'
  ? (typeof ITEM_SCHEMAS)[Motion]
  : (typeof PART_SCHEMAS)[Part];

export function animationOf<
  const Parts extends readonly AnimationPart[],
  Motion extends ItemMotion,
>(parts: Parts, motion: Motion) {
  const shape = Object.fromEntries(
    parts.map((part) => [
      part,
      (part === 'itens' ? ITEM_SCHEMAS[motion] : PART_SCHEMAS[part]).optional(),
    ]),
  );
  return z.strictObject(
    shape as { [Part in Parts[number]]: z.ZodOptional<PartSchema<Part, Motion>> },
  );
}

export const freeMotion = ITEM_SCHEMAS.whole;

export const freeHoverMotion = z.strictObject({ ...timing, hover: z.enum(FREE_HOVERS) });

const DEFAULT_STAGGER = 90;

type Full = Required<Animation>;

const play = (
  entrance: Full['entrance'],
  duration: number,
  delay = 0,
  easing: Full['easing'] = 'suave',
  loop: Full['loop'] = 'nenhuma',
  hover: Hover = 'nenhum',
  stagger = DEFAULT_STAGGER,
): Full => ({ entrance, duration, delay, easing, loop, hover, stagger });

type Preset = Record<AnimationPart, Full>;

const STILL = play('nenhuma', 0);

const PRESETS: Record<AnimationCombo | 'padrao', Preset> = {
  padrao: {
    titulo: play('surgir', 800),
    texto: play('surgir', 800, 150),
    itens: play('surgir', 700, 200, 'suave', 'nenhuma', 'elevar', 110),
    botoes: play('surgir', 700, 300, 'suave', 'nenhuma', 'brilho'),
    midia: play('zoomin', 900, 200),
  },
  elegante: {
    titulo: play('desfoque', 1100),
    texto: play('surgir', 900, 220),
    itens: play('surgir', 800, 250, 'suave', 'nenhuma', 'elevar', 130),
    botoes: play('surgir', 800, 380, 'suave', 'nenhuma', 'brilho'),
    midia: play('desfoque', 1200, 200),
  },
  divertido: {
    titulo: play('elastico', 900, 0, 'elastico'),
    texto: play('balancar', 900, 200),
    itens: play('zoomin', 700, 200, 'elastico', 'flutuar', 'inclinar', 100),
    botoes: play('elastico', 800, 350, 'elastico', 'pulsar', 'magnetico'),
    midia: play('girar', 900, 200, 'elastico', 'flutuar'),
  },
  discreto: {
    titulo: play('surgir', 500, 0, 'rapido'),
    texto: play('surgir', 500, 80, 'rapido'),
    itens: play('surgir', 500, 120, 'rapido', 'nenhuma', 'crescer', 60),
    botoes: play('surgir', 500, 160, 'rapido', 'nenhuma', 'brilho'),
    midia: play('surgir', 500, 100, 'rapido'),
  },
  impactante: {
    titulo: play('zoomout', 900),
    texto: play('revelar', 900, 250),
    itens: play('virar', 800, 250, 'suave', 'nenhuma', 'inclinar', 140),
    botoes: play('zoomin', 700, 450, 'elastico', 'nenhuma', 'magnetico'),
    midia: play('virar', 1000, 200),
  },
  nenhuma: {
    titulo: STILL,
    texto: STILL,
    itens: { ...STILL, stagger: 0 },
    botoes: STILL,
    midia: STILL,
  },
};

const isHoverPart = (part: AnimationPart): part is HoverPart => Object.hasOwn(PART_HOVERS, part);

export function fitAnimation(
  part: AnimationPart,
  value: Animation,
  motion: ItemMotion = 'full',
): Animation {
  const { hover, stagger, ...rest } = value;
  if (!isHoverPart(part)) return rest;
  if (part === 'itens' && motion !== 'full') {
    return motion === 'whole' ? rest : { ...rest, stagger: stagger ?? DEFAULT_STAGGER };
  }
  const allowed: readonly Hover[] = PART_HOVERS[part];
  const kept = hover !== undefined && allowed.includes(hover) ? hover : 'nenhum';
  return part === 'itens'
    ? { ...rest, hover: kept, stagger: stagger ?? DEFAULT_STAGGER }
    : { ...rest, hover: kept };
}

export const STILL_ANIMATION: Animation = STILL;

export function presetAnimation(
  type: AnimatedType,
  preset: AnimationCombo | 'padrao',
): SectionAnimation {
  const table = PRESETS[preset];
  const parts: readonly AnimationPart[] = ANIMATION_PARTS[type];
  return Object.fromEntries(
    parts.map((part) => [part, fitAnimation(part, table[part], ITEM_MOTION[type])]),
  );
}
