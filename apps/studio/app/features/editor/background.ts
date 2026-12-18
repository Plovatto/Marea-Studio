import { BACKGROUND_PATTERNS, type Site } from '@marea/schema';
import type { Section } from '../../lib/sections.ts';
import { editSection } from './items.ts';

export type Background = Section['background'];
export type BackgroundType = Background['type'];

export const BACKGROUND_TYPES = [
  'tema',
  'cor',
  'degrade',
  'efeito',
] as const satisfies readonly BackgroundType[];

export const swatches = (accent: string) => [
  ...new Set(['#0B0B10', '#FAF8F5', '#F1ECFF', accent, '#14213D', '#FDE2E4', '#E2F7EE', '#FFF1B8']),
];

export function backgroundOf(type: BackgroundType, theme: Site['theme']): Background {
  if (type === 'cor') return { type, color: theme.accent };
  if (type === 'degrade') return { type, from: theme.accent, to: theme.accent2, angle: 135 };
  if (type === 'efeito') return { type, pattern: BACKGROUND_PATTERNS[0] };
  return { type };
}

export const setBackground = (site: Site, id: string, background: Background) =>
  editSection(site, id, (section) => ({ ...section, background }));
