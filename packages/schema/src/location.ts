import { z } from 'zod';
import { isPhone } from './contact-links.ts';
import { id, line, paragraph } from './fields.ts';
import { LIMITS } from './limits.ts';

const hoursLines = (value: string) => value.split('\n').length <= LIMITS.locationHoursLines;

export const locationConfig = z.strictObject({
  sectionId: id,
  address: line(0, LIMITS.locationAddress),
  hours: paragraph(0, LIMITS.locationHours).refine(hoursLines, 'has too many lines'),
  phone: line(0, LIMITS.locationPhone).refine(isPhone, 'is not a phone number'),
});

export type LocationConfig = z.infer<typeof locationConfig>;
