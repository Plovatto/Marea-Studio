import type { TitleId } from './ids.ts';
import { alpha, by, clear, drop, edge, linear, radial, rounded, solid, type Build } from './kit.ts';

const MARKER = '#FDE047';

export const TITLES: Record<TitleId, Build> = {
  'title-underline': (ctx) => {
    const from = by(ctx, [92, 88, 82]);
    const line = ctx.colors.accent;
    const gap = clear(line);
    return {
      title: { background: [linear(180, [gap, 0], [gap, from], [line, from], [line, 100])] },
    };
  },
  'title-highlight': (ctx) => {
    const ink = alpha(MARKER, by(ctx, [0.45, 0.65, 0.85]));
    const gap = clear(MARKER);
    return {
      title: {
        background: [linear(180, [gap, 0], [gap, 50], [ink, 50], [ink, 92], [gap, 92], [gap, 100])],
        radius: rounded(4),
      },
    };
  },
  'title-glow': (ctx) => {
    const glow = ctx.colors.accent;
    const core = alpha(glow, by(ctx, [0.14, 0.22, 0.3]));
    return {
      title: {
        background: [radial(50, 50, [core, 0], [clear(glow), 72])],
        shadows: [drop(0, 0, by(ctx, [8, 12, 16]), 0, alpha(glow, by(ctx, [0.18, 0.28, 0.4])))],
        radius: rounded(12),
      },
    };
  },
  'title-shadow-hard': (ctx) => {
    const offset = by(ctx, [2, 3, 4]);
    return { title: { shadows: [drop(offset, offset, 0, 0, ctx.colors.accent2)] } };
  },
  'title-badge': (ctx) => ({
    title: {
      background: [solid(alpha(ctx.colors.accent, by(ctx, [0.1, 0.16, 0.24])))],
      border: edge(1, alpha(ctx.colors.accent, 0.4)),
      radius: rounded(12),
    },
  }),
};
