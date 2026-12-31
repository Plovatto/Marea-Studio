import { LIMITS, STYLE_TARGETS } from '@marea/schema/values';
import type { StyleTarget } from '@marea/schema';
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

export const CARD_BUTTONS: ReadonlySet<string> = new Set([
  'pricing',
  'contact',
  'newsletter',
  'map',
  'testimonials',
]);

const BUTTON_SECTIONS: ReadonlySet<string> = new Set(['hero', 'cta', 'prize_wheel']);

const HERO_BUTTONS = 2;
const HOSTED_FORMS = 1;
const COMPARE_IMAGES = 2;

const freeButtons = (section: Section) =>
  section.free.filter((element) => element.kind === 'botao').length;

export const holdsButtons = (section: Section) =>
  BUTTON_SECTIONS.has(section.type) || CARD_BUTTONS.has(section.type) || freeButtons(section) > 0;

const hostedForms = (section: Section) => (section.type === 'testimonials' ? HOSTED_FORMS : 0);

const cardsOf = (section: Section) =>
  (ITEM_CARDS.has(section.type) ? Math.max(1, section.items.length) : 1) + hostedForms(section);

const buttonsOf = (section: Section) => {
  const own = section.type === 'hero' ? HERO_BUTTONS : 1;
  const plans = section.type === 'pricing' ? Math.max(1, section.items.length) : own;
  return plans + hostedForms(section) + freeButtons(section);
};

const imagesOf = (section: Section) => {
  if (section.type === 'testimonials') return Math.max(1, section.items.length);
  return section.type === 'before_after' ? COMPARE_IMAGES : 1;
};

export function matchedElements(section: Section, target: StyleTarget) {
  if (target === 'card') return cardsOf(section);
  if (target === 'button') return buttonsOf(section);
  return target === 'image' ? imagesOf(section) : 1;
}

export const animatesStyle = (style: Section['style']) =>
  STYLE_TARGETS.some((target) => style?.[target]?.animation !== undefined);

const COVERED: ReadonlySet<string> = new Set(['imagem', 'mare']);

export const coversSection = (section: Section) => COVERED.has(section.background.type);

const glassWeight = (section: Section) =>
  STYLE_TARGETS.reduce((total, target) => {
    const wanted = section.style?.[target]?.glass !== undefined;
    const ignored = target === 'section' && coversSection(section);
    return wanted && !ignored ? total + matchedElements(section, target) : total;
  }, 0);

export const glassOverflow = (sections: readonly Section[]) =>
  sections.reduce((total, section) => total + glassWeight(section), 0) > LIMITS.glassElements;
