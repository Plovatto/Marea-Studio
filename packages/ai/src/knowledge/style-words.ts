import { type CUSTOM_ANIMATIONS, LIMITS, type CustomStyleKind } from '@marea/schema';

type OwnAnimation = (typeof CUSTOM_ANIMATIONS)[number];

const ANIMATION_WORDS: Record<OwnAnimation, string> = {
  pulsar: 'pulses, beats, breathes',
  brilhar: 'shines, sparkles, blinks softly',
  flutuar: 'floats, moves up and down',
};

const LOOK_WORDS = [
  `very round, pill: radius ${String(LIMITS.customRadius)}. Round: radius 16 to 24. Square, straight: radius 0`,
  'neon: vivid fill, or a near-black fill with a vivid text and border, plus a glow of 14 to 24 in the same vivid color',
  'glassy: pale fill close to the page color, border 1 a little darker, shadow y 8, blur 24, opacity 15; there is no real transparency',
  '3D, raised: shadow y 4 to 6, blur 0 to 8, a darker tone of the fill, opacity 60 or more',
  'soft, delicate: pastel fill, dark text of the same hue, no border, light shadow',
  'elegant, premium: near-black or cream fill, gold or deep accent, border 1, radius 0 to 6',
  'brutalist: flat vivid fill, black border 3 to 4, radius 0, shadow y 6, blur 0, black, opacity 100',
  'minimal: one flat fill, small radius, nothing else',
  'gradient, sunset, rainbow: gradient of the two main colors, angle 135',
  'outlined: fill of the page color, border 2 in the accent color, text in the accent color',
  `animation, only when asked: ${Object.entries(ANIMATION_WORDS)
    .map(([value, words]) => `${value} (${words})`)
    .join(', ')}`,
];

const BACKGROUND_WORDS = [
  'sky, sunset, sea, fade: gradient; sunset is orange to purple, sea is navy to teal',
  'dotted: pontos. Squared, grid paper: grade. Striped: listras. Grainy, film: granulado. Spotlight: holofote. A pattern has no color of its own: it uses the theme',
  'moving, alive, liquid, waves, aurora, lava: mare, with speed near 0.6 when calm and near 1.2 when lively',
  'clean, minimal: one flat pale color',
];

export const STYLE_WORDS: Record<CustomStyleKind, readonly string[]> = {
  buttons: LOOK_WORDS,
  cards: LOOK_WORDS,
  backgrounds: BACKGROUND_WORDS,
};

export const NOT_IN_A_STYLE =
  'No style has: a picture, an icon, a video, a custom shape, 3D rotation, real transparency or blur, a hover or click effect, a sound, a font or size of its own, text, code.';
