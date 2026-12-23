import {
  type customLookSchema,
  gradientEnd,
  gradientStops,
  readable,
  TEXT_CONTRAST,
  worstContrast,
} from '@marea/schema';
import type { z } from 'zod';

type Look = z.output<typeof customLookSchema>;

export function legibleLook(look: Look): Look {
  const { fill, gradient, text } = look;
  if (text === undefined) return look;
  if (fill !== undefined) return { ...look, text: readable(text, [fill]) };
  if (gradient === undefined) return look;
  const { from, to } = gradient;
  const stops = gradientStops(from, to);
  const ink = readable(text, stops);
  if (worstContrast(ink, stops) >= TEXT_CONTRAST) return { ...look, text: ink };
  const anchored = readable(text, [from]);
  return {
    ...look,
    text: anchored,
    gradient: { ...gradient, to: gradientEnd(from, to, anchored) },
  };
}
