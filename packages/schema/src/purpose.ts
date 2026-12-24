import { z } from 'zod';

export const GOALS = [
  'sell',
  'capture_leads',
  'book',
  'portfolio',
  'inform',
  'event',
  'other',
] as const;

export const VIBES = ['warm', 'trustworthy', 'creative', 'premium', 'natural'] as const;

export const MAX_GOALS = 2;

export type Goal = (typeof GOALS)[number];
export type Vibe = (typeof VIBES)[number];

export const goalsSchema = z
  .array(z.enum(GOALS))
  .max(MAX_GOALS)
  .refine((goals) => new Set(goals).size === goals.length, 'has a repeated goal');

export const vibeSchema = z.enum(VIBES);

export function toggleGoal(goals: readonly Goal[], goal: Goal): Goal[] {
  if (goals.includes(goal)) return goals.filter((entry) => entry !== goal);
  return goals.length >= MAX_GOALS ? [...goals] : [...goals, goal];
}
