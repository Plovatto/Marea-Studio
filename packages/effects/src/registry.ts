import { STYLE_TARGETS, type SectionStyle, type StyleTarget } from '@marea/schema';
import { BACKGROUNDS } from './backgrounds.ts';
import { BUTTONS } from './buttons.ts';
import {
  BACKGROUND_IDS,
  BUTTON_IDS,
  EFFECT_CATEGORIES,
  SURFACE_IDS,
  TITLE_IDS,
  type EffectCategory,
  type EffectId,
} from './ids.ts';
import type { Build, Ctx } from './kit.ts';
import { SURFACES } from './surfaces.ts';
import { TITLES } from './titles.ts';

export const BUILDS: Record<EffectId, Build> = {
  ...SURFACES,
  ...BACKGROUNDS,
  ...BUTTONS,
  ...TITLES,
};

const IDS_OF = {
  surface: SURFACE_IDS,
  background: BACKGROUND_IDS,
  button: BUTTON_IDS,
  title: TITLE_IDS,
} as const satisfies Record<EffectCategory, readonly EffectId[]>;

const SAMPLE: Ctx = {
  colors: { accent: '#0E6E78', accent2: '#FF7A3D', surface: '#FFFFFF', ink: '#111827' },
  level: 0,
};

export const targetsOf = (style: SectionStyle): StyleTarget[] =>
  STYLE_TARGETS.filter((target) => style[target] !== undefined);

export interface EffectInfo {
  id: EffectId;
  category: EffectCategory;
  targets: StyleTarget[];
}

export const EFFECTS: readonly EffectInfo[] = EFFECT_CATEGORIES.flatMap((category) =>
  IDS_OF[category].map((id) => ({
    id,
    category,
    targets: targetsOf(BUILDS[id](SAMPLE)),
  })),
);
