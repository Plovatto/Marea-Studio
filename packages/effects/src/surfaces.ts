import { mix } from '@marea/schema';
import type { SurfaceId } from './ids.ts';
import {
  alpha,
  black,
  by,
  conic,
  drop,
  edge,
  glassOf,
  hardOutline,
  inner,
  rounded,
  slowly,
  solid,
  white,
  type Build,
} from './kit.ts';

const FROSTED = '#FFFFFF';
const SMOKE = '#0B0B14';
const PAPER = '#FBF8F2';
const BLACK = '#000000';

const HOLO = ['#F9A8D4', '#67E8F9', '#FDE68A', '#C4B5FD', '#F9A8D4'] as const;

const HOLO_STEP = 25;

export const SURFACES: Record<SurfaceId, Build> = {
  'glass-clear': (ctx) => ({
    card: {
      glass: glassOf(
        by(ctx, [10, 14, 20]),
        by(ctx, [120, 140, 160]),
        FROSTED,
        by(ctx, [25, 35, 45]),
      ),
      border: edge(1, white(0.5)),
      shadows: [drop(0, 6, 14, -4, black(by(ctx, [0.12, 0.18, 0.24])))],
      radius: rounded(20),
    },
  }),
  'glass-dark': (ctx) => ({
    card: {
      glass: glassOf(
        by(ctx, [14, 18, 24]),
        120,
        mix(ctx.colors.accent, SMOKE, 0.9),
        by(ctx, [45, 55, 65]),
      ),
      border: edge(1, white(0.12)),
      shadows: [drop(0, 6, 14, -4, black(by(ctx, [0.35, 0.5, 0.6])))],
      radius: rounded(18),
    },
  }),
  'glass-tint': (ctx) => ({
    card: {
      glass: glassOf(12, 140, ctx.colors.accent, by(ctx, [22, 30, 40])),
      border: edge(1, white(0.4)),
      shadows: [
        inner(0, 1, 0, 0, white(0.35)),
        drop(0, 6, 14, -4, alpha(ctx.colors.accent, by(ctx, [0.2, 0.3, 0.4]))),
      ],
      radius: rounded(18),
    },
  }),
  'glass-pill': (ctx) => ({
    button: {
      glass: glassOf(by(ctx, [8, 10, 14]), 150, FROSTED, by(ctx, [40, 50, 60])),
      border: edge(1, white(0.5)),
      shadows: [drop(0, 4, 12, -4, black(0.2))],
      radius: rounded('pill'),
    },
  }),
  'soft-float': (ctx) => ({
    card: {
      background: [solid(ctx.colors.surface)],
      shadows: [
        drop(0, 1, 2, 0, black(by(ctx, [0.04, 0.06, 0.08]))),
        drop(0, 6, 10, -4, black(by(ctx, [0.06, 0.08, 0.1]))),
        drop(0, 10, 16, -10, black(by(ctx, [0.08, 0.12, 0.16]))),
      ],
      radius: rounded(16),
    },
  }),
  paper: (ctx) => ({
    card: {
      background: [solid(PAPER)],
      border: edge(1, black(0.06)),
      shadows: [
        drop(0, 1, 0, 0, black(0.08)),
        drop(0, 8, 14, -10, black(by(ctx, [0.14, 0.2, 0.26]))),
      ],
      radius: rounded(6),
    },
  }),
  clay: (ctx) => ({
    card: {
      background: [solid(mix(ctx.colors.accent, FROSTED, by(ctx, [0.85, 0.8, 0.7])))],
      shadows: [
        drop(0, 8, 14, -6, black(by(ctx, [0.1, 0.14, 0.18]))),
        inner(0, -3, 1, 0, black(0.08)),
        inner(0, 3, 1, 0, white(0.7)),
      ],
      radius: rounded(28),
    },
  }),
  'neumorph-light': (ctx) => ({
    card: {
      background: [solid(ctx.colors.surface)],
      shadows: [
        drop(6, 6, 8, 0, black(by(ctx, [0.08, 0.12, 0.16]))),
        drop(-6, -6, 8, 0, white(0.9)),
      ],
      radius: rounded(20),
    },
  }),
  'outline-bold': (ctx) => ({ card: hardOutline(ctx, by(ctx, [3, 6, 8]), 8) }),
  brutalist: (ctx) => {
    const offset = by(ctx, [4, 8, 12]);
    return {
      card: {
        background: [solid(ctx.colors.accent)],
        border: edge(by(ctx, [2, 3, 4]), BLACK),
        shadows: [drop(offset, offset, 0, 0, BLACK)],
        radius: rounded(0),
      },
    };
  },
  'duo-edge': (ctx) => {
    const thickness = by(ctx, [2, 3, 4]);
    return {
      card: {
        background: [solid(ctx.colors.surface)],
        shadows: [
          inner(0, thickness, 0, 0, ctx.colors.accent),
          inner(0, -thickness, 0, 0, ctx.colors.accent2),
          drop(0, 6, 10, -4, black(0.1)),
        ],
        radius: rounded(16),
      },
    };
  },
  'neon-edge': (ctx) => ({
    card: {
      background: [solid(mix(ctx.colors.accent, SMOKE, 0.94))],
      border: edge(by(ctx, [1, 2, 2]), ctx.colors.accent),
      shadows: [
        drop(0, 0, 12, 0, alpha(ctx.colors.accent, by(ctx, [0.4, 0.6, 0.8]))),
        drop(0, 0, 16, 0, alpha(ctx.colors.accent, by(ctx, [0.2, 0.3, 0.4]))),
      ],
      radius: rounded(14),
    },
  }),
  holo: (ctx) => {
    const strength = by(ctx, [0.25, 0.35, 0.5]);
    return {
      card: {
        background: [
          conic(
            0,
            50,
            50,
            ...HOLO.map((tone, index) => [alpha(tone, strength), index * HOLO_STEP] as const),
          ),
          solid(FROSTED),
        ],
        radius: rounded(18),
        ...slowly(ctx, 'gradient_shift', 14_000),
      },
    };
  },
  'inset-engraved': (ctx) => ({
    card: {
      background: [solid(ctx.colors.surface)],
      shadows: [
        inner(0, 2, 2, 0, black(by(ctx, [0.12, 0.18, 0.24]))),
        inner(0, -1, 0, 0, white(0.7)),
      ],
      radius: rounded(12),
    },
  }),
};
