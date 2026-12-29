import type { Site } from '@marea/schema';
import { STYLE_TARGETS } from '@marea/schema/values';
import { sectionPalette } from './colors.ts';
import { sectionMotion } from './motion.ts';
import { announcementOn } from './nav-palette.ts';
import { isMoved } from './offset-moved.ts';
import { pageStyle, paletteVariables, type Variables } from './theme.ts';

export interface FirstPaint {
  siteStyle: Variables;
  sectionStyle: Variables;
  site: Record<string, string | undefined>;
  section: Record<string, string | undefined>;
  eyebrow: string | undefined;
  title: string | undefined;
  lead: string | undefined;
}

const stylesAny = (style: Site['sections'][number]['style']) =>
  STYLE_TARGETS.some((target) => style?.[target] !== undefined);

const present = (text: string | undefined) =>
  text === undefined || text === '' ? undefined : text;

export function firstPaintOf(
  site: Pick<Site, 'sections' | 'theme' | 'nav'>,
): FirstPaint | undefined {
  const first = site.sections.find((section) => !section.hidden);
  if (first?.type !== 'hero') return undefined;
  const { theme, nav } = site;
  const { hide, offsets, content } = first;
  const eyebrow = hide.selo ? undefined : present(content.eyebrow);
  const title = hide.titulo ? undefined : present(content.title);
  const lead = hide.texto ? undefined : present(content.subtitle);
  if (title === undefined && lead === undefined) return undefined;
  if (isMoved(offsets.selo) || isMoved(offsets.titulo) || isMoved(offsets.texto)) return undefined;
  if (sectionMotion(first, theme.energy).moving || stylesAny(first.style)) return undefined;
  const palette = sectionPalette(first.background, theme.pageBg, theme.accent);
  return {
    siteStyle: pageStyle(theme),
    sectionStyle: paletteVariables(palette),
    site: {
      'data-title-case': theme.titleCase,
      'data-nav-size': nav.size,
      'data-nav-logo': nav.logo.size,
      'data-nav-style': nav.style,
      'data-nav-layout': nav.layout,
      'data-nav-ann': announcementOn(site) ? 'true' : undefined,
    },
    section: {
      'data-type': 'hero',
      'data-variant': first.variant,
      'data-show': first.showOn,
      'data-padding': first.padding,
      'data-align': first.variant === 'centro' ? 'center' : 'left',
      'data-lead-pc': first.showOn === 'cel' ? undefined : 'true',
      'data-lead-cel': first.showOn === 'pc' ? undefined : 'true',
    },
    eyebrow,
    title,
    lead,
  };
}
