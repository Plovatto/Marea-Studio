import { BACKGROUND_PATTERNS, IMAGE_EFFECTS, roomForMare, type Site } from '@marea/schema';
import type { Section } from '../../../lib/sections.ts';
import { editSection } from '../shared/index.ts';
import { DEFAULT_MARE, type Mare } from './mare-presets.ts';

export type Background = Section['background'];
export type BackgroundType = Background['type'];

export const BACKGROUND_TYPES = [
  'tema',
  'cor',
  'degrade',
  'imagem',
  'efeito',
  'mare',
] as const satisfies readonly BackgroundType[];

export const TYPE_KEYS = {
  tema: 'bgTheme',
  cor: 'bgColor',
  degrade: 'bgGradient',
  imagem: 'bgImage',
  efeito: 'bgEffect',
  mare: 'bgMare',
} as const satisfies Record<BackgroundType, string>;

type Photo = Extract<Background, { type: 'imagem' }>;
export type PaintType = Exclude<BackgroundType, 'imagem'>;

export const swatches = (accent: string) => [
  ...new Set(['#0B0B10', '#FAF8F5', '#F1ECFF', accent, '#14213D', '#FDE2E4', '#E2F7EE', '#FFF1B8']),
];

export function backgroundOf(type: PaintType, theme: Site['theme']): Background {
  if (type === 'cor') return { type, color: theme.accent };
  if (type === 'degrade') return { type, from: theme.accent, to: theme.accent2, angle: 135 };
  if (type === 'efeito') return { type, pattern: BACKGROUND_PATTERNS[0] };
  if (type === 'mare') return DEFAULT_MARE;
  return { type };
}

export const setBackground = (site: Site, id: string, background: Background) =>
  background.type === 'mare' && !roomForMare(site, id)
    ? site
    : editSection(site, id, (section) => ({ ...section, background }));

export const presetInUse = (presets: Site['customStyles']['backgrounds'], current: Background) => {
  const shown = JSON.stringify(current);
  return presets.find((preset) => JSON.stringify(preset.background) === shown)?.id;
};

export const photoOf = (imageKey: string, current: Background): Photo =>
  current.type === 'imagem'
    ? { ...current, imageKey }
    : { type: 'imagem', imageKey, effect: IMAGE_EFFECTS[0], overlay: 45 };

export const setPhoto = (site: Site, id: string, imageKey: string) =>
  editSection(site, id, (section) => ({
    ...section,
    background: photoOf(imageKey, section.background),
  }));

export type MareEdit = (update: (mare: Mare) => Mare, editing?: string) => boolean;

export const editMare = (site: Site, id: string, update: (mare: Mare) => Mare) =>
  editSection(site, id, (section) =>
    section.background.type === 'mare'
      ? { ...section, background: update(section.background) }
      : section,
  );
