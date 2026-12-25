import { z } from 'zod';
import type { AnimatedType } from './animation.ts';
import { LIMITS } from './limits.ts';

const coordinate = z.int().min(-LIMITS.offset).max(LIMITS.offset);

const layer = z.int().min(-LIMITS.layer).max(LIMITS.layer);

const offsetSchema = z.strictObject({ x: coordinate, y: coordinate, layer: layer.optional() });

export type Offset = z.infer<typeof offsetSchema>;

export const offsetMap = z
  .record(z.string(), offsetSchema)
  .refine(
    (offsets) => Object.keys(offsets).length <= LIMITS.positioned,
    'positions too many things',
  );

const HEADING_PARTS = ['titulo', 'texto'] as const;

export const MOVABLE_PARTS = {
  hero: ['titulo', 'texto', 'selo', 'botoes', 'midia'],
  benefits: HEADING_PARTS,
  how_it_works: HEADING_PARTS,
  pricing: HEADING_PARTS,
  faq: HEADING_PARTS,
  testimonials: HEADING_PARTS,
  map: HEADING_PARTS,
  contact: HEADING_PARTS,
  newsletter: HEADING_PARTS,
  booking: HEADING_PARTS,
  cta: HEADING_PARTS,
  tilt_cards: HEADING_PARTS,
  card_stack: HEADING_PARTS,
  card_fan: HEADING_PARTS,
  carousel: HEADING_PARTS,
  scratch_card: HEADING_PARTS,
  prize_wheel: HEADING_PARTS,
  gravity_tags: HEADING_PARTS,
  before_after: HEADING_PARTS,
  countdown: HEADING_PARTS,
} as const satisfies Record<AnimatedType, readonly string[]>;

export const MOVABLE_ITEM_TYPES = [
  'benefits',
  'how_it_works',
  'pricing',
  'faq',
  'testimonials',
  'tilt_cards',
] as const satisfies readonly AnimatedType[];

const ITEM_TYPES: ReadonlySet<string> = new Set(MOVABLE_ITEM_TYPES);

interface Positionable {
  type: string;
  items: readonly { id: string }[];
}

const movableItems = ({ type, items }: Positionable) =>
  ITEM_TYPES.has(type) ? items.map((item) => item.id) : [];

export function unknownOffsetKey(
  section: Positionable & { offsets: Readonly<Record<string, unknown>> },
  parts: readonly string[],
) {
  const known = new Set([...parts, ...movableItems(section)]);
  return Object.keys(section.offsets).find((key) => !known.has(key));
}

export function withoutOffsets<T extends { offsets: Readonly<Record<string, Offset>> }>(
  section: T,
  gone: (key: string) => boolean,
): T {
  return {
    ...section,
    offsets: Object.fromEntries(Object.entries(section.offsets).filter(([key]) => !gone(key))),
  };
}

export function withoutOrphanOffsets<
  T extends Positionable & { offsets: Readonly<Record<string, Offset>> },
>(section: T, parts: readonly string[]): T {
  if (unknownOffsetKey(section, parts) === undefined) return section;
  const known = new Set([...parts, ...movableItems(section)]);
  return withoutOffsets(section, (key) => !known.has(key));
}
