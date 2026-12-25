import { z } from 'zod';

const ACTIONS = ['create_page', 'adjust'] as const;

export type CreditAction = (typeof ACTIONS)[number];

export const creditActionSchema = z.enum(ACTIONS);

export const CREDIT_WEIGHTS: Record<CreditAction, number> = {
  create_page: 10,
  adjust: 1,
};

export const creditsFor = (action: CreditAction): number => CREDIT_WEIGHTS[action];

export const ASSIST_DEPTHS = ['tweak', 'redesign'] as const;

export type AssistDepth = (typeof ASSIST_DEPTHS)[number];

export const assistDepthSchema = z.enum(ASSIST_DEPTHS);

export const REDESIGN_CREDITS = 3;

export const assistCredits = (depth: AssistDepth): number =>
  depth === 'redesign' ? REDESIGN_CREDITS : CREDIT_WEIGHTS.adjust;

export type LedgerAction = CreditAction | 'translate';

export const TRANSLATION_CREDITS = {
  charsPerCredit: 2000,
  batchChars: 6000,
  maxCalls: 30,
} as const;

export const translationCredits = (chars: number): number =>
  chars <= 0 ? 0 : Math.max(1, Math.ceil(chars / TRANSLATION_CREDITS.charsPerCredit));

export const REFUNDS_PER_DAY = 3;

export const QUOTA_MINIMUM = 10;
export const QUOTA_MAXIMUM = 100;
const POOL_RESERVE_PERCENT = 20;
export const DEFAULT_POOL_CREDITS = 2000;

const dailyInputSchema = z.strictObject({
  pool: z.int().min(0).max(10_000_000),
  activeUsers: z.int().min(0).max(10_000_000),
});

export function dailyQuota(input: { pool: number; activeUsers: number }): number {
  const { pool, activeUsers } = dailyInputSchema.parse(input);
  const shared = Math.floor((pool * (100 - POOL_RESERVE_PERCENT)) / 100);
  const each = Math.floor(shared / Math.max(activeUsers, 1));
  return Math.min(QUOTA_MAXIMUM, Math.max(QUOTA_MINIMUM, each));
}
