import type { Site } from '@marea/schema';
import { useMemo } from 'react';
import { sectionPalette } from './colors.ts';
import { useLook } from './section-looks.ts';
import type { Section } from './types.ts';

export function usePalette(section: Section, theme: Site['theme']) {
  const { background } = section;
  const { pageBg, accent } = theme;
  const look = useLook(section.id);
  const plain = useMemo(
    () => sectionPalette(background, pageBg, accent),
    [background, pageBg, accent],
  );
  return look ?? plain;
}
