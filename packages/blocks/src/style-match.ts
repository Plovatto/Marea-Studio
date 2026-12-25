import { STYLE_TARGETS, type StyleTarget } from '@marea/schema';
import type { Section } from './types.ts';

const ITEM_CARDS = new Set([
  'benefits',
  'tilt_cards',
  'pricing',
  'testimonials',
  'card_stack',
  'card_fan',
  'carousel',
]);

export const SCRIPTED_CARDS: ReadonlySet<string> = new Set(['card_stack', 'card_fan', 'carousel']);

const HERO_BUTTONS = 2;
const COMPARE_IMAGES = 2;

const freeButtons = (section: Section) =>
  section.free.filter((element) => element.kind === 'botao').length;

export function matchedElements(section: Section, target: StyleTarget) {
  if (target === 'card')
    return ITEM_CARDS.has(section.type) ? Math.max(1, section.items.length) : 1;
  if (target === 'button') {
    const own = section.type === 'hero' ? HERO_BUTTONS : 1;
    return (
      (section.type === 'pricing' ? Math.max(1, section.items.length) : own) + freeButtons(section)
    );
  }
  if (target === 'image') {
    if (section.type === 'testimonials') return Math.max(1, section.items.length);
    return section.type === 'before_after' ? COMPARE_IMAGES : 1;
  }
  return 1;
}

export const animatesStyle = (style: Section['style']) =>
  STYLE_TARGETS.some((target) => style?.[target]?.animation !== undefined);
