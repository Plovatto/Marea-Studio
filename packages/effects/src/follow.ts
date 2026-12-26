import type { SectionStyle, Site } from '@marea/schema';
import { applyEffect, expandEffect, holdsEffect, type EffectRequest } from './apply.ts';
import { EFFECT_IDS, EFFECT_INTENSITIES } from './ids.ts';
import { colorsOf, type EffectColors } from './kit.ts';
import { targetsOf } from './registry.ts';

const REQUESTS: readonly EffectRequest[] = EFFECT_IDS.flatMap((id) =>
  EFFECT_INTENSITIES.map((intensity) => ({ id, intensity })),
);

const sameColors = (before: EffectColors, after: EffectColors) =>
  JSON.stringify(before).toUpperCase() === JSON.stringify(after).toUpperCase();

function refreshed(style: SectionStyle, before: EffectColors, after: EffectColors): SectionStyle {
  const done = new Set<string>();
  let next = style;
  for (const request of REQUESTS) {
    const patch = expandEffect(request, before);
    const owned = targetsOf(patch);
    if (owned.some((target) => done.has(target)) || !holdsEffect(style, patch)) continue;
    const applied = applyEffect(next, request, after);
    if (!applied.ok) continue;
    next = applied.style;
    for (const target of owned) done.add(target);
  }
  return next;
}

export function followTheme(site: Site, theme: Site['theme']): Site {
  const before = colorsOf(site.theme);
  const after = colorsOf(theme);
  if (sameColors(before, after)) return { ...site, theme };
  const sections = site.sections.map((section) => {
    const { style } = section;
    if (style === undefined) return section;
    const next = refreshed(style, before, after);
    return next === style ? section : { ...section, style: next };
  });
  return sections.some((section, index) => section !== site.sections[index])
    ? { ...site, theme, sections }
    : { ...site, theme };
}
