import type { Site } from '@marea/schema';
import { pagePalette, sectionPalette } from './colors.ts';
import { paletteVariables, type Variables } from './theme.ts';
import type { Section } from './types.ts';

type Palette = ReturnType<typeof pagePalette>;

function paletteFor(site: Site, first: Section | undefined): Palette {
  const { theme, nav } = site;
  if (nav.style === 'colorido') {
    return sectionPalette({ type: 'cor', color: theme.accent }, theme.pageBg, theme.accent);
  }
  if (nav.style === 'transparente') {
    return sectionPalette(first?.background ?? { type: 'tema' }, theme.pageBg, theme.accent);
  }
  return pagePalette(theme.pageBg, theme.accent);
}

export function navVariables(site: Site, first: Section | undefined): Variables {
  const palette = paletteFor(site, first);
  const raised = site.nav.style === 'solido' || site.nav.style === 'flutuante';
  return {
    ...paletteVariables(palette),
    background: 'transparent',
    '--mb-nav-bg': raised ? palette.surface : palette.background,
    '--mb-nav-fg': palette.fg,
  };
}
