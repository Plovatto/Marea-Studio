import {
  ANIMATION_PARTS,
  fitAnimation,
  ITEM_MOTION,
  presetAnimation,
  STILL_ANIMATION,
  type Animation,
  type AnimationCombo,
  type AnimationPart,
  type SectionAnimation,
  type Site,
} from '@marea/schema';
import type { Section } from '../../../lib/sections.ts';
import { editSection } from '../shared/index.ts';
import type { PartRef } from '../move/index.ts';

export const RHYTHMS = [
  { id: 'calm', energy: 20 },
  { id: 'normal', energy: 50 },
  { id: 'lively', energy: 85 },
] as const;

export type Rhythm = (typeof RHYTHMS)[number]['id'];

export function rhythmOf(energy: number): Rhythm {
  if (energy <= 30) return 'calm';
  return energy >= 70 ? 'lively' : 'normal';
}

export const SPEEDS = [
  { id: 'fast', duration: 450 },
  { id: 'normal', duration: 800 },
  { id: 'slow', duration: 1300 },
] as const;

export type Speed = (typeof SPEEDS)[number]['id'];

export function speedOf(duration: number): Speed | undefined {
  if (duration === 0) return undefined;
  return SPEEDS.reduce((best, speed) =>
    Math.abs(speed.duration - duration) < Math.abs(best.duration - duration) ? speed : best,
  ).id;
}

export const FIRST_DURATION = 700;

export const partsOf = (section: Section): readonly AnimationPart[] =>
  ANIMATION_PARTS[section.type];

const PART_OF_MARK: Readonly<Record<string, AnimationPart>> = {
  titulo: 'titulo',
  texto: 'texto',
  selo: 'texto',
  botoes: 'botoes',
  btn2: 'botoes',
  midia: 'midia',
};

export function animationPartOf(ref: PartRef): AnimationPart | undefined {
  if (ref.itemId !== undefined) return 'itens';
  return ref.hide ? PART_OF_MARK[ref.hide] : undefined;
}

export function animationAt(section: Section, part: AnimationPart): Animation {
  const animation: SectionAnimation = section.animation;
  return animation[part] ?? fitAnimation(part, STILL_ANIMATION, ITEM_MOTION[section.type]);
}

export const setPartAnimation = (site: Site, id: string, part: AnimationPart, value: Animation) =>
  editSection(site, id, (section) => ({
    ...section,
    animation: {
      ...section.animation,
      [part]: fitAnimation(part, value, ITEM_MOTION[section.type]),
    },
  }));

export const applyCombo = (site: Site, id: string, combo: AnimationCombo) =>
  editSection(site, id, (section) => ({
    ...section,
    animation: presetAnimation(section.type, combo),
  }));

export function animateEverywhere(site: Site, sourceId: string): Site {
  const source = site.sections.find((section) => section.id === sourceId);
  if (!source) return site;
  const from: SectionAnimation = source.animation;
  const shared = new Set(partsOf(source));
  return site.sections.reduce(
    (current, target) =>
      editSection(current, target.id, (section) => {
        const own: SectionAnimation = section.animation;
        const entries = partsOf(section).flatMap((part) => {
          const value = shared.has(part) ? from[part] : own[part];
          const motion = ITEM_MOTION[section.type];
          return value ? [[part, fitAnimation(part, value, motion)] as const] : [];
        });
        return { ...section, animation: Object.fromEntries(entries) };
      }),
    site,
  );
}
