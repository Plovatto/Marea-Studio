import type { Site } from '@marea/schema';
import { useMemo } from 'react';
import { sectionPalette } from './colors.ts';
import type { Section } from './types.ts';

export function usePalette(section: Section, theme: Site['theme']) {
  const { background } = section;
  const { pageBg, accent } = theme;
  return useMemo(() => sectionPalette(background, pageBg, accent), [background, pageBg, accent]);
}
