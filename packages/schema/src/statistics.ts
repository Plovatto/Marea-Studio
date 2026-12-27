import { z } from 'zod';
import { STATISTICS_BUTTON_ID } from './statistics-rules.ts';

export const statisticsButtonId = z.string().regex(STATISTICS_BUTTON_ID);

export const statisticsConfig = z.strictObject({});

export type StatisticsConfig = z.infer<typeof statisticsConfig>;

export const statisticsRequest = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('visit') }),
  z.strictObject({ kind: z.literal('click'), button: statisticsButtonId }),
]);

export type StatisticsRequest = z.infer<typeof statisticsRequest>;
