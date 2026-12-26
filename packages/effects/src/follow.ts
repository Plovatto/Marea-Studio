import type { SectionStyle, Site, StyleTarget } from '@marea/schema';
import {
  buildEffect,
  effectColors,
  holdsEffect,
  placeEffect,
  type EffectRequest,
} from './apply.ts';
import { EFFECT_IDS, EFFECT_INTENSITIES } from './ids.ts';
import { colorsOf, type EffectColors } from './kit.ts';
import { targetsOf } from './registry.ts';

interface Recipe {
  request: EffectRequest;
  before: SectionStyle;
  owned: StyleTarget[];
}

const REQUESTS: readonly EffectRequest[] = EFFECT_IDS.flatMap((id) =>
  EFFECT_INTENSITIES.map((intensity) => ({ id, intensity })),
);

const recipesFor = (colors: EffectColors): Recipe[] =>
  REQUESTS.map((request) => {
    const before = buildEffect(request, colors);
    return { request, before, owned: targetsOf(before) };
  });

const sameColors = (before: EffectColors, after: EffectColors) =>
  JSON.stringify(before) === JSON.stringify(after);

function refreshed(
  style: SectionStyle,
  recipes: readonly Recipe[],
  after: EffectColors,
): SectionStyle {
  const done = new Set<StyleTarget>();
  let next = style;
  for (const { request, before, owned } of recipes) {
    if (owned.some((target) => done.has(target)) || !holdsEffect(style, before, owned)) continue;
    next = placeEffect(next, buildEffect(request, after), owned);
    for (const target of owned) done.add(target);
  }
  return next;
}

export function followTheme(site: Site, theme: Site['theme']): Site {
  const before = effectColors.parse(colorsOf(site.theme));
  const after = effectColors.parse(colorsOf(theme));
  if (sameColors(before, after)) return { ...site, theme };
  let recipes: Recipe[] | undefined;
  const sections = site.sections.map((section) => {
    const { style } = section;
    if (style === undefined) return section;
    recipes ??= recipesFor(before);
    const next = refreshed(style, recipes, after);
    return next === style ? section : { ...section, style: next };
  });
  return sections.some((section, index) => section !== site.sections[index])
    ? { ...site, theme, sections }
    : { ...site, theme };
}
