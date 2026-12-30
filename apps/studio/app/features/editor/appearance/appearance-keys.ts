import type { Site } from '@marea/schema';
import type { Rhythm } from './animation.ts';
import type { ReadyStyleId } from './ready-styles.ts';

type Theme = Site['theme'];

export const READY_STYLE_KEYS = {
  marea: 'styleMarea',
  elegantNight: 'styleElegantNight',
  paperInk: 'stylePaperInk',
  tech: 'styleTech',
  sweet: 'styleSweet',
  minimal: 'styleMinimal',
  nature: 'styleNature',
  impact: 'styleImpact',
  luxury: 'styleLuxury',
} as const satisfies Record<ReadyStyleId, string>;

export const STYLE_KEYS = {
  solido: 'buttonSolid',
  contorno: 'buttonOutline',
  pilula: 'buttonPill',
  vidro: 'buttonGlass',
  suave: 'buttonSoft',
  degrade: 'buttonGradient',
  sombra: 'buttonShadow',
  tresd: 'buttonRaised',
  brutal: 'buttonBrutal',
  neon: 'buttonNeon',
  contraste: 'buttonContrast',
  sublinhado: 'buttonUnderline',
} as const satisfies Record<Theme['button'], string>;

export const CARD_KEYS = {
  borda: 'cardBorder',
  sombra: 'cardShadow',
  vidro: 'cardGlass',
  preenchido: 'cardFilled',
  limpo: 'cardClean',
  neon: 'cardNeon',
  brutal: 'cardBrutal',
  degrade: 'cardGradient',
  papel: 'cardPaper',
  elevado: 'cardRaised',
} as const satisfies Record<Theme['card'], string>;

export const SIZE_KEYS = { p: 'sizeSmall', m: 'sizeMedium', g: 'sizeLarge' } as const;

export const TITLE_SIZE_KEYS = {
  p: 'titleSizeP',
  m: 'titleSizeM',
  g: 'titleSizeG',
  gg: 'titleSizeGG',
} as const satisfies Record<Theme['titleSize'], string>;

export const WEIGHT_KEYS = {
  300: 'weightThin',
  400: 'weightNormal',
  600: 'weightStrong',
  800: 'weightExtra',
} as const satisfies Record<Theme['headingWeight'], string>;

export const CASE_KEYS = {
  normal: 'caseNormal',
  upper: 'caseUpper',
} as const satisfies Record<Theme['titleCase'], string>;

export const CORNER_KEYS = {
  0: 'cornersSquare',
  6: 'cornersSlight',
  14: 'cornersMedium',
  22: 'cornersRound',
  32: 'cornersVeryRound',
} as const;

export const RHYTHM_KEYS = {
  calm: 'rhythmCalm',
  normal: 'rhythmNormal',
  lively: 'rhythmLively',
} as const satisfies Record<Rhythm, string>;
