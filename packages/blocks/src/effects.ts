import type { Site } from '@marea/schema';

type Background = Site['sections'][number]['background'];
export type Pattern = Extract<Background, { type: 'efeito' }>['pattern'];
type Paint = (alpha: number) => string;

interface Effect {
  ink: 'accent' | 'grain';
  alpha: number;
  image: (paint: Paint, dark: boolean) => string;
  thumb: (paint: Paint) => string;
}

const MAX_ALPHA = 255;

const hex = (value: number) => value.toString(16).padStart(2, '0').toUpperCase();

const EFFECTS: Record<Pattern, Effect> = {
  pontos: {
    ink: 'accent',
    alpha: 0x55,
    image: (paint) => `radial-gradient(${paint(0x55)} 1.4px,transparent 1.6px) 0 0/22px 22px`,
    thumb: (paint) => `radial-gradient(${paint(MAX_ALPHA)} 1.2px,transparent 1.4px) 0 0/7px 7px`,
  },
  grade: {
    ink: 'accent',
    alpha: 0x33,
    image: (paint) =>
      `linear-gradient(${paint(0x33)} 1px,transparent 1px) 0 0/32px 32px,linear-gradient(90deg,${paint(0x33)} 1px,transparent 1px) 0 0/32px 32px`,
    thumb: (paint) =>
      `linear-gradient(${paint(0x55)} 1px,transparent 1px) 0 0/8px 8px,linear-gradient(90deg,${paint(0x55)} 1px,transparent 1px) 0 0/8px 8px`,
  },
  listras: {
    ink: 'accent',
    alpha: 0x22,
    image: (paint) =>
      `repeating-linear-gradient(135deg,${paint(0x22)} 0 14px,transparent 14px 32px)`,
    thumb: (paint) => `repeating-linear-gradient(135deg,${paint(0x44)} 0 4px,transparent 4px 9px)`,
  },
  granulado: {
    ink: 'grain',
    alpha: 0x22,
    image: (paint, dark) =>
      `radial-gradient(${paint(dark ? 0x22 : 0x18)} 1px,transparent 1px) 0 0/4px 4px,radial-gradient(${paint(dark ? 0x14 : 0x10)} 1px,transparent 1px) 2px 2px/5px 5px`,
    thumb: (paint) => `radial-gradient(${paint(0x30)} 1px,transparent 1px) 0 0/3px 3px`,
  },
  holofote: {
    ink: 'accent',
    alpha: 0x55,
    image: (paint) => `radial-gradient(ellipse at 50% 0%,${paint(0x55)},transparent 65%)`,
    thumb: (paint) => `radial-gradient(ellipse at 50% 0%,${paint(0x88)},transparent 70%)`,
  },
};

export function effectPaint(pattern: Pattern, accent: string, dark: boolean) {
  const effect = EFFECTS[pattern];
  const grain = dark ? '#FFFFFF' : '#000000';
  const ink = effect.ink === 'accent' ? accent : grain;
  const paint: Paint = (alpha) => `${ink}${hex(alpha)}`;
  return {
    ink,
    weight: effect.alpha / MAX_ALPHA,
    image: effect.image(paint, dark),
    thumb: effect.thumb(paint),
  };
}
