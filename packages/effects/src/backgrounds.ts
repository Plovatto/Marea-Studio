import { mix, type SectionStyle, type StyleFill } from '@marea/schema';
import type { BackgroundId } from './ids.ts';
import {
  alpha,
  by,
  clear,
  conic,
  linear,
  radial,
  slowly,
  solid,
  white,
  type Build,
  type Ctx,
} from './kit.ts';

const NIGHT = '#0B0B14';
const WHITE = '#FFFFFF';

const FADE_AT = 65;

const veiled = (ctx: Ctx) => by(ctx, [70, 85, 100]);

const painted = (ctx: Ctx, fills: StyleFill[]): SectionStyle => ({
  background: { background: fills, opacity: veiled(ctx) },
});

export const BACKGROUNDS: Record<BackgroundId, Build> = {
  aurora: (ctx) => {
    const strength = by(ctx, [0.35, 0.5, 0.65]);
    const { accent, accent2 } = ctx.colors;
    return {
      background: {
        background: [
          radial(
            20,
            25,
            [alpha(accent, strength), 0],
            [alpha(mix(accent, accent2, 0.5), strength / 2), 35],
            [clear(accent), FADE_AT],
          ),
          radial(80, 35, [alpha(accent2, strength), 0], [clear(accent2), FADE_AT]),
          linear(180, ['#0A0A18', 0], ['#12122A', 100]),
        ],
        ...slowly(ctx, 'gradient_shift', 30_000),
      },
    };
  },
  'mesh-soft': (ctx) => {
    const strength = by(ctx, [0.5, 0.7, 0.9]);
    const first = mix(ctx.colors.accent, WHITE, 0.45);
    const second = mix(ctx.colors.accent2, WHITE, 0.5);
    return painted(ctx, [
      radial(15, 15, [alpha(first, strength), 0], [clear(first), 70]),
      radial(85, 80, [alpha(second, strength), 0], [clear(second), 70]),
      solid(WHITE),
    ]);
  },
  'mesh-night': (ctx) => {
    const strength = by(ctx, [0.35, 0.5, 0.65]);
    return painted(ctx, [
      radial(15, 20, [alpha(ctx.colors.accent, strength), 0], [clear(ctx.colors.accent), 70]),
      radial(85, 80, [alpha(ctx.colors.accent2, strength), 0], [clear(ctx.colors.accent2), 70]),
      solid(NIGHT),
    ]);
  },
  sunset: (ctx) => painted(ctx, [linear(180, ['#FF9A6B', 0], ['#FF5E8A', 45], ['#6A4CFF', 100])]),
  ocean: (ctx) => painted(ctx, [linear(170, ['#00C6FF', 0], ['#0072FF', 55], ['#0A1A4A', 100])]),
  'purple-pink': (ctx) =>
    painted(ctx, [linear(135, ['#7C3AED', 0], ['#C026D3', 50], ['#EC4899', 100])]),
  candy: (ctx) =>
    painted(ctx, [
      conic(0, 50, 50, ['#FFD6E8', 0], ['#D6E8FF', 33], ['#E8FFD6', 66], ['#FFD6E8', 100]),
    ]),
  forest: (ctx) => painted(ctx, [linear(160, ['#0F2E22', 0], ['#1F5D43', 55], ['#3F8F5F', 100])]),
  desert: (ctx) => painted(ctx, [linear(180, ['#F6E7D0', 0], ['#EAC9A3', 55], ['#D9A47A', 100])]),
  'mono-ink': (ctx) =>
    painted(ctx, [
      radial(50, 0, [white(by(ctx, [0.06, 0.1, 0.14])), 0], [white(0), 60]),
      linear(180, ['#0A0A0A', 0], ['#1B1B1F', 100]),
    ]),
  spotlight: (ctx) => ({
    background: {
      background: [
        radial(
          50,
          0,
          [alpha(ctx.colors.accent, by(ctx, [0.2, 0.3, 0.4])), 0],
          [clear(ctx.colors.accent), 60],
        ),
      ],
    },
  }),
  'stripes-soft': (ctx) => {
    const band = alpha(ctx.colors.accent, by(ctx, [0.05, 0.08, 0.12]));
    const gap = clear(ctx.colors.accent);
    return {
      background: {
        background: [
          linear(135, [band, 0], [band, 33], [gap, 33], [gap, 66], [band, 66], [band, 100]),
        ],
      },
    };
  },
  'sky-day': (ctx) =>
    painted(ctx, [
      radial(25, 20, [white(0.7), 0], [white(0), 45]),
      radial(75, 35, [white(0.6), 0], [white(0), 40]),
      linear(180, ['#CFE9FF', 0], ['#F5FBFF', 100]),
    ]),
};
