import { z } from 'zod';
import type { AnimatedType } from './animation.ts';
import { LIMITS } from './limits.ts';

const coordinate = z.int().min(-LIMITS.offset).max(LIMITS.offset);

export const offsetSchema = z.strictObject({ x: coordinate, y: coordinate });

export type Offset = z.infer<typeof offsetSchema>;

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
