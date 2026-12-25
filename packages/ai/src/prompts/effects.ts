import {
  EFFECT_CATEGORIES,
  EFFECT_INTENSITIES,
  EFFECTS,
  effectDescription,
  type EffectCategory,
} from '@marea/effects';
import {
  DECORATION_ANCHORS,
  DECORATION_COLORS,
  DECORATION_TAGS,
  LIMITS,
  STYLE_ANIMATIONS,
  STYLE_BLEND_MODES,
  STYLE_BORDER_STYLES,
  STYLE_MAX_CONTINUOUS,
  STYLE_RANGES,
  STYLE_TARGETS,
} from '@marea/schema';
import {
  ART_EXAMPLE,
  MOOD_LINES,
  STYLE_EXAMPLES,
  STYLE_RULES,
  TRADE_LOOKS,
} from '../knowledge/index.ts';
import { OFFERED_EFFECT_IDS } from '../tools/style-tools.ts';
import { block, prompt } from './build.ts';

const list = (values: readonly (string | number)[]) => values.join(', ');

const range = (name: keyof typeof STYLE_RANGES) =>
  `${String(STYLE_RANGES[name].min)} to ${String(STYLE_RANGES[name].max)}`;

const PARTS_OF: Record<EffectCategory, string> = {
  surface: 'cards',
  background: 'the section background',
  button: 'the buttons',
  title: 'the title',
};

const offered = new Set<string>(OFFERED_EFFECT_IDS);

const categoryLine = (category: EffectCategory) => {
  const entries = EFFECTS.filter(
    (effect) => effect.category === category && offered.has(effect.id),
  ).map((effect) => `${effect.id} (${effectDescription('en', effect.id).replace(/\.$/u, '')})`);
  return `${category}, on ${PARTS_OF[category]}: ${entries.join('; ')}.`;
};

const GALLERY_LINES = [
  `apply_effect takes sectionId, one effect id of this list and an intensity (${list(EFFECT_INTENSITIES)}). The effect uses the colors of the page theme.`,
  ...EFFECT_CATEGORIES.map(categoryLine),
  'Effects of different categories stack on the same section. A second effect of the same category replaces the first.',
];

const PRIMITIVE_LINES = [
  `set_style: style is an object whose keys are the parts (${list(STYLE_TARGETS)}). Each part is replaced as a whole by what you send. A part may have these fields, and a field the part does not allow is refused: background (a list of fills: {"type":"solid","color"}, {"type":"linear","angle","stops":[{"color","position"}]}, {"type":"radial","shape":"circle" or "ellipse","x","y","stops"}, {"type":"conic","angle","x","y","stops"}), glass {blur,saturation,tint,opacity,highlight true or false}, shadows [{x,y,blur,spread,color,inset true or false}], border {width,style,color}, radius {topLeft,topRight,bottomRight,bottomLeft}, opacity, filter {blur,brightness,contrast,saturate,grayscale} and blend (image only), transform ({scale,translateX,translateY} on card, button and title; {rotate,scale} on image), animation {preset,duration}. Example: {"card":{"background":[{"type":"solid","color":"#FFFFFF"}],"radius":{"topLeft":16,"topRight":16,"bottomRight":16,"bottomLeft":16}}}.`,
  'Colors: #RRGGBB or rgba(r, g, b, a) with a from 0 to 1. Never a color name, never a url.',
  `background: 1 to 3 layers (solid, linear, radial or conic fills), 2 to 6 stops, positions ${range('position')}, angle ${range('angle')}.`,
  `glass: blur ${range('glassBlur')}, saturation ${range('glassSaturation')}, opacity ${range('glassOpacity')} percent, a tint color. At most ${String(LIMITS.glassElements)} glass elements per page.`,
  `shadows: ${range('shadows')} layers, x and y ${range('shadowOffset')}, blur ${range('shadowBlur')}, spread ${range('shadowSpread')}. border width ${range('borderWidth')} (${list(STYLE_BORDER_STYLES)}). radius ${range('radius')} or pill.`,
  `opacity ${range('opacity')} percent: never hides. filter blur ${range('blur')}, brightness and contrast ${range('brightness')}, saturate ${range('saturate')}, grayscale ${range('grayscale')}. rotate ${range('rotate')} degrees, scale ${range('scale')} percent. blend: ${list(STYLE_BLEND_MODES)}.`,
  `animation presets: continuous ${list(STYLE_ANIMATIONS.continuous)} (${range('continuousDuration')} ms), once ${list(STYLE_ANIMATIONS.once)} (${range('onceDuration')} ms). At most ${String(STYLE_MAX_CONTINUOUS)} continuous animation per section.`,
  'The text color is fixed by the page: the page keeps text readable over any style you set.',
  'No HTML, no CSS text, no scripts and no web address in any field.',
];

const DECORATION_LINES = [
  `add_decoration: anchor one of ${list(DECORATION_ANCHORS)}; size ${String(LIMITS.decorationSizeMin)} to ${String(LIMITS.decorationSize)}; rotation -${String(LIMITS.decorationRotation)} to ${String(LIMITS.decorationRotation)}; opacity ${String(LIMITS.decorationOpacityMin)} to 100 (${String(LIMITS.decorationTitleOpacity)} at most on behind-title). At most 12 per page.`,
  `art is a JSON tree {"tag","attrs","children"}, never SVG text. Tags: ${list(DECORATION_TAGS)}. The root is svg with a viewBox. fill and stroke are one of ${list(DECORATION_COLORS)} or none, so the art follows the theme.`,
  `Keep the art small: ${String(LIMITS.decorationNodes)} elements at most and a few short paths. Example of a root with one circle: ${ART_EXAMPLE}`,
  'The page shows each decoration as id, anchor, size, rotation, opacity and the number of shapes. Change one by removing it with remove_decoration and adding another.',
];

const tradeLine = ({ trade, effects, art, avoid }: (typeof TRADE_LOOKS)[number]) => {
  const drawn = art === undefined ? '' : `; art: ${art}`;
  return `${trade}: ${list(effects)}${drawn}. Avoid ${avoid}.`;
};

export const effectsPart = prompt(
  block('style_rules', STYLE_RULES),
  block('effects_gallery', GALLERY_LINES),
  block('style_primitives', PRIMITIVE_LINES),
  block('decorations', DECORATION_LINES),
  block('style_by_trade', TRADE_LOOKS.map(tradeLine)),
  block('style_by_mood', MOOD_LINES),
);

export const effectsExamples = block('style_examples', STYLE_EXAMPLES);
