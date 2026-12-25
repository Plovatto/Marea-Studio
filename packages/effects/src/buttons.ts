import { mix } from '@marea/schema';
import type { ButtonId } from './ids.ts';
import {
  alpha,
  by,
  drop,
  edge,
  glassOf,
  hardOutline,
  linear,
  rounded,
  slowly,
  solid,
  white,
  type Build,
} from './kit.ts';

const SMOKE = '#0B0B14';
const SLATE = '#111827';
const FROSTED = '#FFFFFF';
const BLACK = '#000000';

export const BUTTONS: Record<ButtonId, Build> = {
  'btn-neon': (ctx) => ({
    button: {
      background: [solid(alpha(SMOKE, 0.85))],
      border: edge(by(ctx, [1, 2, 2]), ctx.colors.accent),
      shadows: [
        drop(0, 0, 12, 0, alpha(ctx.colors.accent, by(ctx, [0.4, 0.6, 0.8]))),
        drop(0, 0, 16, 0, alpha(ctx.colors.accent, by(ctx, [0.15, 0.3, 0.4]))),
      ],
      radius: rounded('pill'),
      ...slowly(ctx, 'pulse', 4000),
    },
  }),
  'btn-glass': (ctx) => ({
    button: {
      glass: glassOf(by(ctx, [8, 10, 14]), 140, FROSTED, by(ctx, [35, 45, 55])),
      border: edge(1, white(0.5)),
      radius: rounded('pill'),
    },
  }),
  'btn-gradient': (ctx) => ({
    button: {
      background: [linear(90, [ctx.colors.accent, 0], [ctx.colors.accent2, 100])],
      shadows: [drop(0, 6, 12, -4, alpha(ctx.colors.accent, by(ctx, [0.3, 0.45, 0.6])))],
      radius: rounded('pill'),
      ...slowly(ctx, 'gradient_shift', 6000),
    },
  }),
  'btn-solid-soft': (ctx) => ({
    button: {
      background: [solid(ctx.colors.accent)],
      shadows: [drop(0, 8, 14, -6, alpha(ctx.colors.accent, by(ctx, [0.25, 0.35, 0.45])))],
      radius: rounded(12),
    },
  }),
  'btn-outline-hard': (ctx) => ({ button: hardOutline(ctx, by(ctx, [2, 4, 5]), 8) }),
  'btn-sheen': (ctx) => ({
    button: {
      background: [
        linear(
          110,
          [SLATE, 0],
          [SLATE, 40],
          [mix(SLATE, FROSTED, by(ctx, [0.2, 0.3, 0.4])), 50],
          [SLATE, 60],
          [SLATE, 100],
        ),
      ],
      radius: rounded(10),
      ...slowly(ctx, 'gradient_shift', 5000),
    },
  }),
  'btn-ghost': (ctx) => ({
    button: {
      background: [solid(alpha(ctx.colors.ink, by(ctx, [0.02, 0.04, 0.08])))],
      border: edge(1, alpha(ctx.colors.ink, by(ctx, [0.25, 0.3, 0.4]))),
      radius: rounded(10),
    },
  }),
  'btn-3d': (ctx) => ({
    button: {
      background: [solid(ctx.colors.accent)],
      shadows: [drop(0, by(ctx, [3, 4, 5]), 0, 0, mix(ctx.colors.accent, BLACK, 0.4))],
      radius: rounded(12),
    },
  }),
  'btn-pill': (ctx) => ({
    button: {
      background: [solid(ctx.colors.accent)],
      shadows: [drop(0, 4, 8, -2, alpha(ctx.colors.accent, by(ctx, [0.2, 0.35, 0.5])))],
      radius: rounded('pill'),
    },
  }),
};
