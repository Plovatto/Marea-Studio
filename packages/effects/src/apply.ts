import {
  colorSchema,
  isContinuous,
  sectionStyleSchema,
  STYLE_TARGETS,
  type AnimationPreset,
  type SectionStyle,
  type StyleTarget,
} from '@marea/schema';
import { z } from 'zod';
import { EFFECT_IDS, EFFECT_INTENSITIES } from './ids.ts';
import { levelOf, type EffectColors } from './kit.ts';
import { BUILDS, targetsOf } from './registry.ts';

export const effectColors = z.strictObject({
  accent: colorSchema,
  accent2: colorSchema,
  surface: colorSchema,
  ink: colorSchema,
});

export const effectRequest = z.strictObject({
  id: z.enum(EFFECT_IDS),
  intensity: z.enum(EFFECT_INTENSITIES),
});

export type EffectRequest = z.infer<typeof effectRequest>;

export type Applied =
  | { ok: true; style: SectionStyle; replaced: StyleTarget[] }
  | { ok: false; reason: 'request' | 'colors' | 'style' };

interface Moving {
  animation?: { preset: AnimationPreset } | undefined;
}

const stilled = <T extends Moving>(target: T) => {
  const { animation, ...rest } = target;
  return animation !== undefined && isContinuous(animation.preset) ? rest : target;
};

export const buildEffect = ({ id, intensity }: EffectRequest, colors: EffectColors): SectionStyle =>
  BUILDS[id]({ colors, level: levelOf(intensity) });

export function expandEffect(request: EffectRequest, colors: EffectColors): SectionStyle {
  return buildEffect(effectRequest.parse(request), effectColors.parse(colors));
}
const definedValues = (value: Record<string, unknown>): unknown[] =>
  Object.values(value).filter((entry) => entry !== undefined);

const sameText = (left: string, right: string) =>
  left === right || left.toUpperCase() === right.toUpperCase();

function sameValue(left: unknown, right: unknown): boolean {
  if (typeof left === 'string' && typeof right === 'string') return sameText(left, right);
  if (left === null || right === null || typeof left !== 'object' || typeof right !== 'object') {
    return left === right;
  }
  if (Array.isArray(left) || Array.isArray(right)) {
    return (
      Array.isArray(left) &&
      Array.isArray(right) &&
      left.length === right.length &&
      left.every((entry, index) => sameValue(entry, right[index]))
    );
  }
  const own = left as Record<string, unknown>;
  const other = right as Record<string, unknown>;
  return (
    definedValues(own).length === definedValues(other).length &&
    Object.entries(own).every(([key, entry]) => entry === undefined || sameValue(entry, other[key]))
  );
}

export function holdsEffect(
  current: SectionStyle,
  patch: SectionStyle,
  owned: readonly StyleTarget[],
): boolean {
  return owned.every((target) => {
    const element = patch[target];
    const held = current[target];
    return (
      held !== undefined &&
      element !== undefined &&
      (sameValue(held, element) || sameValue(held, stilled(element)))
    );
  });
}

const keepsMotion = (current: SectionStyle, owned: readonly string[]) =>
  STYLE_TARGETS.some((target) => {
    const preset = current[target]?.animation?.preset;
    return !owned.includes(target) && preset !== undefined && isContinuous(preset);
  });

export function placeEffect(
  current: SectionStyle | undefined,
  patch: SectionStyle,
  owned: readonly StyleTarget[],
): SectionStyle {
  const still = keepsMotion(current ?? {}, owned);
  const placed = Object.fromEntries(
    owned.map((target) => {
      const element = patch[target];
      return [target, still && element ? stilled(element) : element];
    }),
  );
  return { ...current, ...placed };
}

const replacedTargets = (
  current: SectionStyle | undefined,
  owned: readonly StyleTarget[],
  next: SectionStyle,
) =>
  owned.filter((target) => {
    const before = current?.[target];
    return before !== undefined && JSON.stringify(before) !== JSON.stringify(next[target]);
  });

export function applyEffect(
  current: SectionStyle | undefined,
  request: unknown,
  colors: EffectColors,
): Applied {
  const parsed = effectRequest.safeParse(request);
  if (!parsed.success) return { ok: false, reason: 'request' };
  if (!effectColors.safeParse(colors).success) return { ok: false, reason: 'colors' };
  const patch = expandEffect(parsed.data, colors);
  const owned = targetsOf(patch);
  const merged = sectionStyleSchema.safeParse(placeEffect(current, patch, owned));
  if (!merged.success) return { ok: false, reason: 'style' };
  return { ok: true, style: merged.data, replaced: replacedTargets(current, owned, merged.data) };
}
