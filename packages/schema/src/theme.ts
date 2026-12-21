import { z } from 'zod';
import {
  BUTTON_STYLES,
  CARD_STYLES,
  FONTS,
  HEADING_WEIGHTS,
  RADII,
  SIZES,
  TITLE_CASES,
  TITLE_SIZES,
} from './enums.ts';
import { color, id } from './fields.ts';
import { LIMITS } from './limits.ts';

export const theme = z.strictObject({
  pageBg: color,
  accent: color,
  accent2: color,
  fontHeading: z.enum(FONTS),
  fontBody: z.enum(FONTS),
  headingWeight: z.literal(HEADING_WEIGHTS),
  titleSize: z.enum(TITLE_SIZES),
  titleCase: z.enum(TITLE_CASES),
  radius: z.literal(RADII),
  button: z.enum(BUTTON_STYLES),
  card: z.enum(CARD_STYLES),
  buttonSize: z.enum(SIZES),
  buttonUpper: z.boolean(),
  buttonArrow: z.boolean(),
  energy: z.int().min(0).max(LIMITS.energy),
  customButton: id.optional(),
  customCard: id.optional(),
});
