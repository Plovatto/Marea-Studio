import type { Site } from '@marea/schema';
import { sectionPalette } from './colors.ts';
import { pageStyle, paletteVariables, type Variables } from './theme.ts';

export interface FirstPaint {
  siteStyle: Variables;
  titleCase: Site['theme']['titleCase'];
  sectionStyle: Variables;
  section: { type: 'hero'; variant: string; padding: string; align: string; show: string };
  title: string | undefined;
  lead: string | undefined;
}

const present = (text: string | undefined) =>
  text === undefined || text === '' ? undefined : text;

export function firstPaintOf(site: Pick<Site, 'sections' | 'theme'>): FirstPaint | undefined {
  const first = site.sections.find((section) => !section.hidden);
  if (first?.type !== 'hero') return undefined;
  const { theme } = site;
  const title = first.hide.titulo ? undefined : present(first.content.title);
  const lead = first.hide.texto ? undefined : present(first.content.subtitle);
  if (title === undefined && lead === undefined) return undefined;
  const palette = sectionPalette(first.background, theme.pageBg, theme.accent);
  return {
    siteStyle: pageStyle(theme),
    titleCase: theme.titleCase,
    sectionStyle: paletteVariables(palette),
    section: {
      type: 'hero',
      variant: first.variant,
      padding: first.padding,
      align: first.variant === 'centro' ? 'center' : 'left',
      show: first.showOn,
    },
    title,
    lead,
  };
}
