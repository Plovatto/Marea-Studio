import {
  colorSchema,
  STYLE_ANIMATIONS,
  sectionStyleSchema,
  STYLE_TARGETS,
  type AnimationPreset,
  type SectionStyle,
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
  { ok: true; style: SectionStyle } | { ok: false; reason: 'request' | 'style' };

const CONTINUOUS: readonly AnimationPreset[] = STYLE_ANIMATIONS.continuous;

const isContinuous = (preset: AnimationPreset) => CONTINUOUS.includes(preset);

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

const keepsMotion = (current: SectionStyle, owned: readonly string[]) =>
  STYLE_TARGETS.some((target) => {
    const preset = current[target]?.animation?.preset;
    return !owned.includes(target) && preset !== undefined && isContinuous(preset);
  });

export function applyEffect(
  current: SectionStyle | undefined,
  request: unknown,
  colors: EffectColors,
): Applied {
  const parsed = effectRequest.safeParse(request);
  if (!parsed.success) return { ok: false, reason: 'request' };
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
  return merged.success ? { ok: true, style: merged.data } : { ok: false, reason: 'style' };
}
