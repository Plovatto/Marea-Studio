import { remember } from './remember.ts';

export const TEXT_CONTRAST = 4.5;

const WHITE = '#FFFFFF';
const BLACK = '#000000';
const BLEND_STEPS = 100;
const GRADIENT_SAMPLES = [0.25, 0.5, 0.75, 1];

const channels = (hex: string) =>
  [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));

const LEVELS = 256;

const LINEAR = Array.from({ length: LEVELS }, (_, value) => {
  const channel = value / (LEVELS - 1);
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
});

export function luminanceOf(red: number, green: number, blue: number) {
  const at = (value: number) => LINEAR[Math.min(LEVELS - 1, Math.max(0, Math.round(value)))] ?? 0;
  return 0.2126 * at(red) + 0.7152 * at(green) + 0.0722 * at(blue);
}

export function luminance(hex: string) {
  const [red = 0, green = 0, blue = 0] = channels(hex);
  return luminanceOf(red, green, blue);
}

export const contrastOfLuminances = (first: number, second: number) =>
  (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);

export const contrast = (first: string, second: string) =>
  contrastOfLuminances(luminance(first), luminance(second));

export function mix(from: string, to: string, weight: number) {
  const target = channels(to);
  const blended = channels(from).map((value, index) =>
    Math.round(value + ((target[index] ?? 0) - value) * weight)
      .toString(16)
      .padStart(2, '0'),
  );
  return `#${blended.join('')}`.toUpperCase();
}

export function closestColor(color: string, passes: (candidate: string) => boolean) {
  for (let step = 0; step <= BLEND_STEPS; step += 1) {
    for (const end of [WHITE, BLACK]) {
      const candidate = mix(color, end, step / BLEND_STEPS);
      if (passes(candidate)) return candidate;
    }
  }
  return undefined;
}

export const worstContrast = (color: string, against: readonly string[]) =>
  Math.min(...against.map((background) => contrast(color, background)));

const readables = new Map<string, string>();

export const readable = (color: string, against: readonly string[], floor = TEXT_CONTRAST) =>
  remember(readables, `${color}|${String(floor)}|${against.join()}`, () => {
    const found = closestColor(color, (candidate) => worstContrast(candidate, against) >= floor);
    if (found) return found;
    return worstContrast(WHITE, against) > worstContrast(BLACK, against) ? WHITE : BLACK;
  });

export const gradientStops = (from: string, to: string) =>
  [from, ...GRADIENT_SAMPLES.map((at) => mix(from, to, at))] as const;

export function gradientEnd(from: string, to: string, text: string) {
  const passes = (end: string) =>
    GRADIENT_SAMPLES.every((at) => contrast(text, mix(from, end, at)) >= TEXT_CONTRAST);
  return closestColor(to, passes) ?? from;
}
