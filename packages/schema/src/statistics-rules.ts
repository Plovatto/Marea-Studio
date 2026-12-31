export const STATISTICS_PATH = '/api/estatisticas/contar';

export const STATISTICS_RANGES = [7, 30, 90] as const;

export type StatisticsRange = (typeof STATISTICS_RANGES)[number];

export const STATISTICS_KINDS = ['visit', 'click'] as const;

export type StatisticsKind = (typeof STATISTICS_KINDS)[number];

const BUTTON_SLOTS = ['cta', 'cta2', 'button'] as const;

export const NAV_BUTTON = 'nav';

const SECTION_BUTTON = String.raw`[a-z0-9]{10,24}\.(?:${BUTTON_SLOTS.join('|')})`;

export const STATISTICS_BUTTON_ID = new RegExp(`^(?:${NAV_BUTTON}|${SECTION_BUTTON})$`, 'u');

export const isStatisticsButtonId = (value: unknown): value is string =>
  typeof value === 'string' && STATISTICS_BUTTON_ID.test(value);

export const statisticsRange = (raw: string | null): StatisticsRange =>
  STATISTICS_RANGES.find((range) => String(range) === raw) ?? 30;
