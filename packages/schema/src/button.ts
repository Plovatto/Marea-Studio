import { z } from 'zod';
import { id, line } from './fields.ts';
import { LIMITS } from './limits.ts';

export const button = z.strictObject({
  text: line(1, LIMITS.buttonText),
  targetSectionId: id.optional(),
});
