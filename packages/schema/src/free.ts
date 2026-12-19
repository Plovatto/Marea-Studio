import { z } from 'zod';
import { freeHoverMotion, freeMotion } from './animation.ts';
import { button } from './button.ts';
import {
  FREE_IMAGE_CORNERS,
  FREE_IMAGE_FRAMES,
  FREE_OPACITIES,
  FREE_SHAPES,
  FREE_TEXT_SIZES,
  FREE_TEXT_WEIGHTS,
  LOGO_FONTS,
  SIZES,
} from './enums.ts';
import { color, id, imageKey, line, paragraph, uniqueIds } from './fields.ts';
import { LIMITS } from './limits.ts';

const placement = {
  id,
  x: z.int().min(0).max(LIMITS.freeX),
  y: z.int().min(0).max(LIMITS.freeY),
  w: z.int().min(LIMITS.freeWidthMin).max(LIMITS.freeWidth),
  rot: z.int().min(-LIMITS.freeRotation).max(LIMITS.freeRotation),
  z: z.int().min(0).max(LIMITS.freeLayer),
  opacity: z.literal(FREE_OPACITIES),
};

const still = { ...placement, animation: freeMotion.optional() };

const hoverable = { ...placement, animation: freeHoverMotion.optional() };

const tint = { color: color.optional() };

export const freeElement = z.discriminatedUnion('kind', [
  z.strictObject({
    ...hoverable,
    kind: z.literal('imagem'),
    image: z.strictObject({ key: imageKey, alt: line(0, LIMITS.imageAlt) }).optional(),
    corners: z.enum(FREE_IMAGE_CORNERS),
    frame: z.enum(FREE_IMAGE_FRAMES),
  }),
  z.strictObject({
    ...still,
    ...tint,
    kind: z.literal('texto'),
    text: paragraph(1, LIMITS.freeText),
    size: z.enum(FREE_TEXT_SIZES),
    font: z.enum(LOGO_FONTS),
    weight: z.enum(FREE_TEXT_WEIGHTS),
  }),
  z.strictObject({
    ...hoverable,
    ...button.shape,
    kind: z.literal('botao'),
    size: z.enum(SIZES),
  }),
  z.strictObject({
    ...still,
    ...tint,
    kind: z.literal('selo'),
    text: line(1, LIMITS.freeBadge),
    spin: z.boolean(),
  }),
  z.strictObject({
    ...still,
    ...tint,
    kind: z.literal('forma'),
    shape: z.enum(FREE_SHAPES),
    glow: z.boolean(),
  }),
  z.strictObject({ ...still, ...tint, kind: z.literal('estrela'), spin: z.boolean() }),
]);

export const freeElements = z
  .array(freeElement)
  .max(LIMITS.freePerSection)
  .refine(uniqueIds, 'repeats an id');
