import type * as Library from '@plovatto/marea-animations';
import { createContext } from 'react';
import type { Mare } from './colors.ts';

export interface MareOptions {
  style: Mare['style'];
  colors: string[];
  background: string;
  speed: number;
  scale: number;
  amplitude: number;
  warp: number;
  sheen: number;
  tilt: number;
  grain: number;
  pointer: Mare['pointer'];
  ripples: number;
  parallax: number;
  seed: number;
  autoplay?: boolean;
}

export interface MareMotion {
  readonly supported: boolean;
  set(options: MareOptions, transition: { duration: number }): unknown;
  play(): unknown;
  pause(): unknown;
  destroy(): void;
}

export interface MareEngine {
  start(host: HTMLElement, options: MareOptions): MareMotion;
  brandColors(accent: string): string[];
}

type MareLibrary = Pick<typeof Library, 'Marea' | 'paletteFrom'>;

const isLibrary = (module: unknown): module is MareLibrary =>
  typeof module === 'object' &&
  module !== null &&
  'Marea' in module &&
  typeof module.Marea === 'function' &&
  'paletteFrom' in module &&
  typeof module.paletteFrom === 'function';

export function mareEngineFrom(module: unknown): MareEngine {
  if (!isLibrary(module)) throw new TypeError('not the Marea animations library');
  const { Marea, paletteFrom } = module;
  return {
    start: (host, options) => new Marea(host, options),
    brandColors: (accent) => paletteFrom(accent, 'analogous'),
  };
}

const withoutEngine = () => Promise.reject(new Error('no Marea animations engine'));

export const MareLoader = createContext<() => Promise<MareEngine>>(withoutEngine);

const SPLASH = { on: 0.8, off: 0.3 } as const;
const PARALLAX = 0.4;

export const mareSettings = (mare: Mare, energy: number): MareOptions => ({
  style: mare.style,
  colors: [...mare.colors],
  background: mare.background,
  speed: Number((mare.speed * (0.5 + energy / 100)).toFixed(3)),
  scale: mare.scale,
  amplitude: mare.amplitude,
  warp: mare.warp,
  sheen: mare.sheen,
  tilt: mare.tilt,
  grain: mare.grain,
  pointer: mare.pointer,
  ripples: mare.splash ? SPLASH.on : SPLASH.off,
  parallax: mare.parallax ? PARALLAX : 0,
  seed: mare.seed,
});
