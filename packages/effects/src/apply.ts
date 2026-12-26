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

export function expandEffect(request: EffectRequest, colors: EffectColors): SectionStyle {
  const { id, intensity } = effectRequest.parse(request);
  return BUILDS[id]({ colors: effectColors.parse(colors), level: levelOf(intensity) });
}

const byKey = (left: [string, unknown], right: [string, unknown]) =>
  left[0].localeCompare(right[0]);

const ordered = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(ordered);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value)
      .sort(byKey)
      .map(([key, entry]) => [key, ordered(entry)]),
  );
};

const sameElement = (left: unknown, right: unknown) =>
  JSON.stringify(ordered(left)).toUpperCase() === JSON.stringify(ordered(right)).toUpperCase();

export function holdsEffect(current: SectionStyle, patch: SectionStyle): boolean {
  return targetsOf(patch).every((target) => {
    const element = patch[target];
    const held = current[target];
    return (
      held !== undefined &&
      element !== undefined &&
      (sameElement(held, element) || sameElement(held, stilled(element)))
    );
  });
}

const keepsMotion = (current: SectionStyle, owned: readonly string[]) =>
  STYLE_TARGETS.some((target) => {
    const preset = current[target]?.animation?.preset;
    return !owned.includes(target) && preset !== undefined && isContinuous(preset);
  });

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
  const still = keepsMotion(current ?? {}, owned);
  const placed = Object.fromEntries(
    owned.map((target) => {
      const element = patch[target];
      return [target, still && element ? stilled(element) : element];
    }),
  );
  const merged = sectionStyleSchema.safeParse({ ...current, ...placed });
  if (!merged.success) return { ok: false, reason: 'style' };
  return { ok: true, style: merged.data, replaced: replacedTargets(current, owned, merged.data) };
}
