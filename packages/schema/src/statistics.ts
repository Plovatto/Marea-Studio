import { z } from 'zod';

export const STATISTICS_PATH = '/api/estatisticas/contar';

export const STATISTICS_RANGES = [7, 30, 90] as const;

export type StatisticsRange = (typeof STATISTICS_RANGES)[number];

export const STATISTICS_KINDS = ['visit', 'click'] as const;

export type StatisticsKind = (typeof STATISTICS_KINDS)[number];

const BUTTON_SLOTS = ['cta', 'cta2', 'button'] as const;

export const NAV_BUTTON = 'nav';

const SECTION_BUTTON = String.raw`[a-z0-9]{10,24}\.(?:${BUTTON_SLOTS.join('|')})`;

export const statisticsButtonId = z
  .string()
  .regex(new RegExp(`^(?:${NAV_BUTTON}|${SECTION_BUTTON})$`, 'u'));

export const statisticsConfig = z.strictObject({});

export type StatisticsConfig = z.infer<typeof statisticsConfig>;

export const statisticsRequest = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('visit') }),
  z.strictObject({ kind: z.literal('click'), button: statisticsButtonId }),
]);

export type StatisticsRequest = z.infer<typeof statisticsRequest>;

export const statisticsRange = (raw: string | null): StatisticsRange =>
  STATISTICS_RANGES.find((range) => String(range) === raw) ?? 30;
